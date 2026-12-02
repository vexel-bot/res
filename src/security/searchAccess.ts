import type { NavigationTab, WorkspaceMember } from '../types';

type SearchRecord = { id: string; workspaceId: string; clientId?: string };
type SearchCandidate = { tabToNavigate: NavigationTab; record?: SearchRecord; recordKind?: 'client' | 'content' };

/** Presentation boundary only; API authorization remains authoritative. */
export function accessibleSearchItems<T extends SearchCandidate>(items: T[], canAccess: (tab: NavigationTab) => boolean, user?: WorkspaceMember): T[] {
  return items.filter(item => {
    if (!canAccess(item.tabToNavigate)) return false;
    const record = item.record;
    if (!record) return true;
    if (!user || record.workspaceId !== user.workspaceId) return false;
    if (user.role === 'master') return true;
    const scope = user.scope;
    if (!scope) return false;
    const clientId = item.recordKind === 'client' ? record.id : record.clientId;
    // Do not expose cached metadata for a different client's restricted scope.
    return scope.allClients || Boolean(clientId && scope.clientIds.includes(clientId))
      || (!clientId && scope.resourceIds.includes(record.id));
  });
}
