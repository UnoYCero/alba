const { readFile, writeFile } = require('node:fs/promises');
const { join } = require('node:path');

const scopedPaths = ['/orbita/api/*', '/orbita/panel', '/orbita/panel/*', '/orbita/review', '/orbita/review/*'];
const handlerName = '___netlify-server-handler';

exports.onBuild = async ({ constants }) => {
  const functions = constants.INTERNAL_FUNCTIONS_SRC || join(process.cwd(), '.netlify', 'functions-internal');
  const handler = join(functions, handlerName, handlerName + '.mjs');
  const source = await readFile(handler, 'utf8');
  const catchAll = /export const config = \{\s*path: ['"]\/\*['"],\s*preferStatic: true,?\s*\}/;
  if (!catchAll.test(source)) {
    throw new Error('Next.js generated an unexpected handler configuration for Órbita routes');
  }
  const matches = [...source.matchAll(new RegExp(catchAll.source, 'g'))];
  if (matches.length !== 1) {
    throw new Error('Next.js server handler had more than one catch-all configuration');
  }
  const config = `export const config = {
  path: '/*',
  preferStatic: true,
  excludedPath: ${JSON.stringify(scopedPaths)},
}`;
  await writeFile(handler, source.replace(catchAll, config));
  console.log('Dedicated Netlify Functions handle the Órbita API and panels.');
};
