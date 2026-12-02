import { apiFetch } from '../../api';

export type CreationKind = 'image' | 'video';
export type StudioFolder = { id: string; name: string };
export type StudioCreation = {
  id: string; title: string; kind: CreationKind; source: 'generated' | 'export'; createdAt: string;
  caption?: string;
  folderId: string | null; documentId: string | null; revision: number | null; jobId: string | null;
  projectId?: string | null; privateReview?: boolean;
  review: string | null; editor: 'motion' | 'video' | 'composition' | 'image' | 'native-image' | null;
};
export type LibraryUpload = { id: string; title: string; caption: string; kind: CreationKind | 'file'; source: 'upload'; createdAt: string; folderId: string | null };
export type LibraryDetails = { title: string; caption: string; folderId: string | null };
export const studioLibraryUrl = '/library';
export const studioCreationUrl = (assetId: string) => `${studioLibraryUrl}?asset=${encodeURIComponent(assetId)}`;
const base = '/api/v1/studios/v1/library';
type Scope = { workspaceId: string; clientId?: string };
const itemCollection = (item: StudioCreation | LibraryUpload) => item.source === 'upload' ? 'uploads' : `creations/${item.kind}`;

export function creationContentUrl(item: Pick<StudioCreation, 'kind' | 'id'>, scope: Scope, download = false) {
  return libraryContentUrl('creations/' + item.kind, item.id, scope, download);
}

export function uploadContentUrl(id: string, scope: Scope, download = false) {
  return libraryContentUrl('uploads', id, scope, download);
}

function libraryContentUrl(collection: string, id: string, scope: Scope, download: boolean) {
  const query = new URLSearchParams({ workspaceId: scope.workspaceId });
  if (scope.clientId) query.set('clientId', scope.clientId);
  if (download) query.set('download', 'true');
  return `${base}/${collection}/${encodeURIComponent(id)}/content?${query}`;
}

export function creationEditorUrl(item: StudioCreation) {
  if (item.privateReview) return item.projectId
    ? `${item.kind === 'video' ? '/studios/video/create' : '/studios/tools/editorial'}?${new URLSearchParams({ project: item.projectId })}`
    : undefined;
  if (!item.documentId || !item.editor) return undefined;
  const routes = { motion: '/studios/video/motion', video: '/studios/video/edit', composition: '/studios/image/edit',
    image: '/studios/image/generate', 'native-image': '/studios/image/edit' };
  const review = item.review && item.review !== 'passed';
  const params = new URLSearchParams({ document: item.documentId });
  if (item.jobId && (item.editor === 'image' || (item.kind === 'video' && review))) params.set('job', item.jobId);
  if (item.editor === 'native-image') params.set('editor', 'native');
  if (['video', 'motion', 'composition'].includes(item.editor) && item.source === 'generated' && !review) params.set('asset', item.id);
  const route = item.kind === 'video' && review && item.jobId ? '/studios/video/create' : routes[item.editor];
  return `${route}?${params}`;
}

export function studioLibraryApi(scope: Scope, module: 'create-image' | 'create-video' | 'library') {
  const headers: Record<string, string> = { 'x-clicko-studio-module': module, 'x-workspace-id': scope.workspaceId };
  if (scope.clientId) headers['x-clicko-client-id'] = scope.clientId;
  return {
    list: (kind: CreationKind, signal: AbortSignal) => apiFetch<StudioCreation[]>(`${base}/creations/${kind}`, { headers, signal }),
    folders: (signal: AbortSignal) => apiFetch<StudioFolder[]>(`${base}/folders`, { headers, signal }),
    create: (name: string, signal: AbortSignal) => apiFetch<StudioFolder>(`${base}/folders`, { method: 'POST', headers, body: JSON.stringify({ name }), signal }),
    uploads: (signal: AbortSignal) => apiFetch<LibraryUpload[]>(`${base}/uploads`, { headers, signal }),
    upload: (file: File, folderId: string | null, signal: AbortSignal) => {
      const body = new FormData();
      body.set('file', file);
      if (folderId) body.set('folder_id', folderId);
      return apiFetch<LibraryUpload>(`${base}/uploads`, { method: 'POST', headers, body, signal });
    },
    details: (item: StudioCreation | LibraryUpload, details: LibraryDetails, signal: AbortSignal) => {
      return apiFetch<LibraryDetails>(`${base}/${itemCollection(item)}/${encodeURIComponent(item.id)}/details`, {
        method: 'PUT', headers, body: JSON.stringify(details), signal,
      });
    },
    move: (item: StudioCreation | LibraryUpload, folderId: string | null, signal: AbortSignal) =>
      apiFetch<{ id: string; folderId: string | null }>(`${base}/${itemCollection(item)}/${encodeURIComponent(item.id)}/folder`, {
        method: 'PUT', headers, body: JSON.stringify({ folderId }), signal,
      }),
  };
}
