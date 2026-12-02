import React from 'react';
import { Film, FolderOpen } from 'lucide-react';
import type { CraftDocument } from '../craft/craftApi';

export function VideoProjectCatalog({ projects, loading, error, onOpen, onReload, disabled }: {
  projects: CraftDocument[]; loading: boolean; error?: string;
  onOpen: (doc: CraftDocument) => void; onReload: () => void; disabled: boolean;
}) {
  const [query, setQuery] = React.useState('');
  const ordered = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const visible = ordered.filter(doc => doc.title.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')));
  return <section className="vp-recent" aria-label="Projetos recentes">
      <header><h2><FolderOpen size={18}/> Projetos recentes</h2>
        <label>Buscar projeto<input type="search" value={query} onChange={event => setQuery(event.target.value)}/></label>
      </header>
      {loading ? <p role="status">Carregando projetos…</p> : error ? <div role="alert"><p>{error}</p><button onClick={onReload}>Tentar novamente</button></div>
        : visible.length ? <ul>{visible.map(doc => <li key={doc.documentId}><button disabled={disabled} onClick={() => onOpen(doc)}>
          <Film size={17}/><span><strong>{doc.title}</strong><small>Revisão {doc.revision} · {new Date(doc.updatedAt).toLocaleDateString('pt-BR')}</small></span><span>Abrir</span>
        </button></li>)}</ul> : <p>{query ? 'Nenhum projeto corresponde à busca.' : 'Os projetos salvos aparecerão aqui.'}</p>}
  </section>;
}
