import { handleUpload } from '@vercel/blob/client';

const allowedContentTypes = [
  'video/mp4',
  'video/x-matroska',
  'video/webm',
  'text/vtt',
  'text/vtt; charset=utf-8',
];

function readUploadKey(clientPayload) {
  if (!clientPayload) return '';
  if (typeof clientPayload === 'object') return String(clientPayload.key || '');
  try { return String(JSON.parse(clientPayload).key || ''); } catch { return ''; }
}

function readBody(request) {
  if (request.body && typeof request.body === 'object') return Promise.resolve(request.body);
  return new Promise((resolve, reject) => {
    let text = '';
    request.setEncoding?.('utf8');
    request.on('data', chunk => { text += chunk; });
    request.on('end', () => { try { resolve(JSON.parse(text || '{}')); } catch (error) { reject(error); } });
    request.on('error', reject);
  });
}

export default async function handler(request, response) {
  try {
    const body = await readBody(request);
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const expectedKey = process.env.CINEPLAY_BLOB_UPLOAD_KEY || '';
        if (!expectedKey || readUploadKey(clientPayload) !== expectedKey) {
          throw new Error('Chave de upload do Vercel inválida.');
        }
        return {
          allowedContentTypes,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ pathname }),
        };
      },
      onUploadCompleted: async ({ blob }) => {
        console.log('CinePlay Blob concluído:', blob.pathname);
      },
    });
    return response.status(200).json(jsonResponse);
  } catch (error) {
    return response.status(400).json({ error: error instanceof Error ? error.message : 'Falha no upload.' });
  }
}
