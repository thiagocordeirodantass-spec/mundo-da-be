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

export async function POST(request) {
  try {
    const body = await request.json();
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
    return Response.json(jsonResponse);
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Falha no upload.' }, { status: 400 });
  }
}
