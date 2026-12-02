export const sankalpaPreviewChannel = Object.freeze({
  tenantId: '53eefea1-ce35-4449-8d93-3ba510577b15',
  wabaId: '104960159087838',
  phoneNumberId: '108422955403864',
});

export function isSankalpaPreviewChannel(channel) {
  return channel?.wabaId === sankalpaPreviewChannel.wabaId &&
    channel.phoneNumberId === sankalpaPreviewChannel.phoneNumberId;
}
