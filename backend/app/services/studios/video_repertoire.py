"""Small server-side catalog. Guides are reference material, without permissions."""

import hashlib
import os
import re
from pathlib import Path

CORE = {
    "voice": ("Voz e leitura", "Marque onde cada fala de fato começa e acaba. Marque separadamente onde o texto fica legível. Reserve tempo para perceber a relação entre imagem e fala. Peça uma escuta sem legenda para conferir nomes e números."),
    "cuts": ("Decupagem e continuidade", "Escolha a informação que muda em cada plano. Compare cortes por gesto, direção do olhar e posição do objeto. Ouça a emenda sem olhar. Use a antecipação ou a cauda da fala quando ajudar a conectar as cenas."),
    "sound": ("Direção sonora", "Comece pela voz. Coloque música, ambiente e efeitos em faixas separadas. Na comparação, mantenha tempo e volume percebido próximos e troque apenas o elemento em análise. Veja se o efeito ajuda a entender a ação."),
    "motion": ("Motion e aha estético", "Apresente uma forma familiar, faça a transformação revelar a ideia e mantenha o resultado visível. Teste sem narração. Exemplo: a área iluminada muda ao girar a Lua, com câmera fixa para preservar a comparação."),
    "story": ("Roteiro e argumento", "Abra com uma pergunta demonstrável. Escolha uma evidência por cena. Use a virada para recontextualizar o começo. Em anúncios, preserve oferta, condições e CTA confirmados no briefing."),
}


def lookup_catalog():
    cards = {key: {"title": title, "text": text, "source": "Clicko · Segundo Cérebro"}
             for key, (title, text) in CORE.items()}
    root = Path(os.getenv("CLICKO_DIRECTION_SKILLS_DIR") or Path(__file__).resolve().parents[4] / ".claude" / "skills")
    for path in sorted(root.glob("*/SKILL.md")):
        name = path.parent.name
        source = path.with_name("CLICKO-SOURCE.txt")
        if not re.fullmatch(r"[a-z0-9-]{1,64}", name) or not source.is_file() or path.is_symlink():
            continue
        if path.stat().st_size > 256_000 or source.stat().st_size > 1024:
            continue
        try:
            raw = path.read_text(encoding="utf-8-sig")
            origin = source.read_text(encoding="utf-8").strip()
        except (OSError, UnicodeError):
            continue
        if not re.fullmatch(r"https://github\.com/[-\w.]+/[-\w.]+/tree/[0-9a-f]{40}", origin):
            continue
        cards["motion/" + name] = {"title": name, "text": raw, "source": origin}
    return cards


def read_card(cards, key, offset):
    card = cards.get(key)
    if not card:
        return {"status": "missing"}
    text = card["text"]
    return {
        "id": key, "title": card["title"], "source": card["source"],
        "sha256": hashlib.sha256(text.encode()).hexdigest(),
        "text": text[offset:offset + 6000],
        "nextOffset": offset + 6000 if offset + 6000 < len(text) else None,
    }
