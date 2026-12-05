export const usageLabels = {
  reference_only: "Somente referência",
  pending: "Permissão a confirmar",
  permission_noted: "Permissão informada",
};

export type SceneExternalReference = {
  id: string;
  title: string;
  url: string;
  usage: keyof typeof usageLabels;
  usageNote: string;
  origin?: { provider: "wikimedia_commons"; author: string; license: string; licenseUrl?: string | null };
};

export function webUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function ReferenceOrigin({ origin }: { origin: SceneExternalReference["origin"] }) {
  if (!origin) return null;
  const licenseUrl = origin.licenseUrl && webUrl(origin.licenseUrl);
  return <p className="text-sm">
    Wikimedia Commons{origin.author && ` · ${origin.author}`}{" · "}{origin.license && "Licença declarada: "}
    {licenseUrl && origin.license ? <a className="underline" href={licenseUrl} target="_blank" rel="noopener noreferrer">{origin.license}</a>
      : origin.license || "Licença indisponível no catálogo"}
  </p>;
}

export function referenceError(items: SceneExternalReference[]) {
  if (items.some(item => !item.title.trim() || !webUrl(item.url))) {
    return "Informe o título e uma URL HTTP ou HTTPS sem credenciais em cada referência.";
  }
  if (items.some(item => item.usage === "permission_noted" && !item.usageNote.trim())) {
    return "Registre a fonte da permissão e as condições de uso.";
  }
  return "";
}

export type ReferenceIntakeReceipt = { pageUrl: string; usageNote: string; origin: SceneExternalReference["origin"] };

export function SceneExternalReferenceList({ items, onImport, receipt, busy }: {
  items: SceneExternalReference[];
  onImport: (referenceId: string) => void;
  receipt: (reference: SceneExternalReference) => ReferenceIntakeReceipt | undefined;
  busy: boolean;
}) {
  return <details className="text-sm">
    <summary className="cursor-pointer">Referências externas ({items.length})</summary>
    <ul className="mt-1 space-y-2">{items.map(item => {
      const href = webUrl(item.url);
      const imported = receipt(item);
      return <li key={item.id}>
        {href ? <a className="underline" href={href} target="_blank" rel="noopener noreferrer">{item.title}</a> : item.title}
        <span> · {usageLabels[item.usage]}</span>
        <ReferenceOrigin origin={imported?.origin ?? item.origin} />
        {item.usageNote && <p className="whitespace-pre-wrap">{item.usageNote}</p>}
        {imported && <p>Arquivo no projeto</p>}
        {!imported && item.usage === "permission_noted" && /^https:\/\/commons\.wikimedia\.org\/\?curid=[1-9]\d*$/.test(item.url)
          && <button type="button" className="underline" disabled={busy} onClick={() => onImport(item.id)}>Importar original para o projeto</button>}
      </li>;
    })}</ul>
  </details>;
}

export function SceneExternalReferenceFields({ items, onChange }: {
  items: SceneExternalReference[];
  onChange: (items: SceneExternalReference[]) => void;
}) {
  function update(id: string, changes: Partial<SceneExternalReference>) {
    onChange(items.map(item => item.id === id ? { ...item, ...changes } : item));
  }

  return <div className="mt-2 grid gap-2">
    <p className="text-sm">Guarde a fonte para consulta. Para usar mídia na montagem, vincule o arquivo pelo acervo.</p>
    {items.map((item, index) => <fieldset key={item.id} className="grid gap-2 rounded border border-current/20 p-2">
      <legend>Referência {index + 1}</legend>
      <label className="grid gap-1">Título da referência
        <input required maxLength={160} value={item.title} onChange={event => update(item.id, { title: event.target.value })} />
      </label>
      <label className="grid gap-1">URL da referência
        <input type="url" required maxLength={2083} value={item.url} onChange={event => update(item.id, {
          url: event.target.value, origin: undefined,
          ...(item.origin ? { usage: "pending", usageNote: "" } : {}),
        })} />
      </label>
      <ReferenceOrigin origin={item.origin} />
      <label className="grid gap-1">Condição de uso
        <select aria-label="Condição de uso" value={item.usage}
          onChange={event => update(item.id, { usage: event.target.value as SceneExternalReference["usage"] })}>
          {Object.entries(usageLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="grid gap-1">Nota de uso
        <textarea rows={2} required={item.usage === "permission_noted"} maxLength={500} value={item.usageNote}
          onChange={event => update(item.id, { usageNote: event.target.value })} />
      </label>
      <button type="button" className="w-fit underline" onClick={() => onChange(items.filter(entry => entry.id !== item.id))}>
        Remover referência {index + 1}
      </button>
    </fieldset>)}
    {items.length < 12 && <button type="button" className="w-fit underline" onClick={() => onChange([
      ...items, { id: crypto.randomUUID(), title: "", url: "", usage: "pending", usageNote: "" },
    ])}>Adicionar referência externa</button>}
    {items.length === 12 && <p className="text-sm">Limite de 12 referências por ficha.</p>}
  </div>;
}
