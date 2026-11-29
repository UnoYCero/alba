import assert from 'node:assert/strict';
import test from 'node:test';
import { prepareSalesReply } from '../orbita-server/sales.mjs';
import { menuImageReply, outboundReply, replyText, withClosingQuestion } from '../orbita-server/reply-media.mjs';
import { stressCases } from './helpers/sales-regression-cases.mjs';

const tenantId = '53eefea1-ce35-4449-8d93-3ba510577b15';
const branches = [
  { id: 'cdmx', name: 'CDMX', aliases: ['Ciudad de México'], coverage: ['Narvarte', 'Del Valle'] },
  { id: 'merida', name: 'Mérida', aliases: [], coverage: ['Montebello'] },
];
const dishes = [{ id: 'tacos', name: 'Tacos de hongos' }, { id: 'bowl', name: 'Bowl de garbanzo' }];
const menus = [
  { id: 'menu-cdmx', name: 'Menú semanal CDMX', branchId: 'cdmx', status: 'abierto', priceMxn: 660, dishIds: ['tacos'] },
  { id: 'menu-merida', name: 'Menú semanal Mérida', branchId: 'merida', status: 'abierto', priceMxn: 620, dishIds: ['bowl'] },
];
const contact = 'soy Alma Paz, mi correo es alma@example.com y mi dirección es Calle Ficticia 37, Narvarte, CDMX, CP 03020';
const checkout = ['hola quiero pedir un paquete en cdmx', 'va', contact, 'sí, esos son', 'así está bien, gracias'];
const menuImage = { menuId: 'menu-cdmx', url: 'https://media.example.com/menu.jpg' };

test('a Sofia reply preserves its menu image, moves the existing question and does not count URL punctuation', () => {
  const menu = menuImageReply(menuImage.url, '¿Quieres consultar el menú? El precio se revisa antes de confirmar.');
  const { reply, added } = withClosingQuestion(menu, '¿Te ayudo con otra cosa?');
  assert.equal(added, false);
  assert.deepEqual(outboundReply(reply), { type: 'image', image: {
    link: menuImage.url,
    caption: 'El precio se revisa antes de confirmar. ¿Quieres consultar el menú?',
  } });
  const link = 'https://payclip.com/pago?ref=abc';
  assert.equal(replyText(withClosingQuestion(`Te comparto tu liga ${link}`, '¿Tienes alguna duda sobre el pago?').reply),
    `Te comparto tu liga ${link}\n\n¿Tienes alguna duda sobre el pago?`);
});

for (const scenario of stressCases(checkout)) {
  test(`${scenario.id} ${scenario.goal}`, async () => {
    let state = {};
    let revision = 0;
    let held = false;
    let quotes = 0;
    const clipEnabled = Boolean(scenario.clipUrl || scenario.clipError);
    const env = {
      ORBITA_SALES_ENABLED: 'true', ORBITA_AI_PROVIDER: 'openai', ORBITA_CREDENTIAL_KEY: 'ab'.repeat(32),
      ORBITA_SALES_PROFILES: JSON.stringify({ [tenantId]: {
        version: 1, mode: 'production', businessName: 'Sankalpa',
        branches: scenario.id === 'S01' ? [{ ...branches[0], menuImage }, branches[1]] : branches,
        faq: { funcionamiento: 'Ofrecemos menús semanales de comida.', pago: 'Las transferencias requieren revisión.' },
        capabilities: { registration: true, orders: true, payments: clipEnabled }, payments: { clipEnabled },
      } }),
    };
    const operations = [];
    const handoffs = [];
    const turns = [];
    const database = { async rpc(name) {
      if (name === 'orbita_handoff') { held = true; return null; }
      if (name === 'orbita_reserve_openai_usage') return true;
      if (name === 'orbita_commerce_skip' || name === 'orbita_save_decision') return null;
      throw Error(`Unexpected database operation: ${name}`);
    } };
    const store = {
      context: async () => ({ state, held, revision }),
      async commit(_job, _owner, expectedRevision, next) {
        assert.equal(expectedRevision, revision);
        state = structuredClone(next);
        revision++;
      },
    };
    const connector = {
      catalog: async () => ({ menus, branches, dishes }),
      async register({ customer }) {
        operations.push({ kind: 'registration', email: customer.email });
        return { customerId: 'synthetic-customer' };
      },
      extraOptions: async () => [{ id: 'extra-test', name: 'Guarnición de verduras' }],
      async quote(input) {
        quotes++;
        const totalMxn = input.quantity * menus.find(menu => menu.id === input.menuId).priceMxn + 60
          + (quotes > 1 ? scenario.requoteIncrease || 0 : 0);
        return { input, menuId: input.menuId, branchId: input.branchId, currency: 'MXN', totalMxn, quoteRevision: JSON.stringify(input) };
      },
      async createOrder({ quote }) {
        if (scenario.orderError) {
          operations.push({ kind: 'order_attempt' });
          throw Error('Synthetic unknown ERP result');
        }
        operations.push({ kind: 'order', total: quote.totalMxn, quantity: quote.input.quantity });
        return { id: `OP-${scenario.id}`, status: 'pending_payment', totalMxn: quote.totalMxn };
      },
      async paymentLink() {
        operations.push({ kind: 'payment_link' });
        if (scenario.clipError) throw Error('Synthetic payment provider failure');
        return { url: scenario.clipUrl };
      },
    };

    for (const [index, line] of scenario.lines.entries()) {
      const { text, media = false } = typeof line === 'string' ? { text: line } : line;
      const id = `${scenario.id}-${index}`;
      const clock = () => Date.parse('2026-11-26T12:00:00-06:00') + index * 1000;
      let plannerCalled = false;
      const result = await prepareSalesReply({ id, tenantId, channelId: 'synthetic-channel', jevEnabled: scenario.turn === index,
        message: { id, body: text, from: '525500000019', mediaId: media ? 'synthetic-file' : null, receivedAt: new Date(clock()).toISOString() },
      }, {
        env, store, database, connector, owner: 'synthetic-worker', clock,
        fetcher: async () => assert.fail('Regression tests cannot call external services'),
        planner: async () => {
          plannerCalled = true;
          return { status: 'classified', plan: { topic: scenario.topic, reply: '' } };
        },
      });
      if (result.alert) handoffs.push({ turn: index + 1, ...result.alert });
      if (!result.held) {
        const reply = replyText(result.reply);
        assert.match(reply, /¿[^¿?]+\?$/, `${scenario.id}, turn ${index + 1} must end in a question`);
        assert.equal((reply.match(/¿/g) || []).length, 1, `${scenario.id}, turn ${index + 1} asks more than once`);
        if (scenario.id === 'S01' && index === 1) assert.equal(outboundReply(result.reply).type, 'image');
      }
      turns.push({ reply: result.held ? null : replyText(result.reply), stage: state.sales?.stage, city: state.sales?.cityId,
        handoff: state.sales?.review?.reason, operations: operations.length, plannerCalled });
    }

    for (const [goal, check] of Object.entries(scenario.checks)) {
      assert.ok(check({ turns, operations, handoffs }), goal);
    }
  });
}
