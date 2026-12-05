"""Prepare local, blinded review of first-viewing answers without scoring them."""

import argparse
import json
from collections import Counter
from pathlib import Path
from uuid import NAMESPACE_URL, UUID, uuid5


ORDERS = {"01": ["x1", "x3"], "02": ["x3", "x2"], "03": ["x2", "x3"], "04": ["x3", "x1"]}
CUTS = {"x1": "Startups inicial", "x2": "Startups releitura", "x3": "Volta"}
FAMILIARITY = {"no": "primeira_exibicao", "yes": "ja_visto", "uncertain": "incerto"}


def load_session(path):
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(data, dict) or data.get("schemaVersion") != 1:
        raise ValueError("Exportação incompatível com o protocolo.")
    if data.get("mode") == "ensaio_tecnico":
        return None
    if data.get("mode") != "participante":
        raise ValueError("Modo de sessão inválido.")
    questionnaire = data.get("questionnaireVersion", 1)
    if type(questionnaire) is not int or questionnaire not in (1, 2):
        raise ValueError("Versão do questionário inválida.")
    identifier = str(UUID(data["sessionId"]))
    code = data.get("session")
    answers = data.get("answers")
    if not isinstance(code, str) or code not in ORDERS or not isinstance(answers, list) or len(answers) != 2:
        raise ValueError("Sessão ou número de respostas inválido.")
    cleaned = []
    for answer, stimulus in zip(answers, ORDERS[code]):
        if not isinstance(answer, dict) or answer.get("stimulus") != stimulus:
            raise ValueError("Ordem de exibição incompatível com o código da sessão.")
        seen = answer.get("seenBefore")
        if not isinstance(seen, str) or seen not in FAMILIARITY:
            raise ValueError("Familiaridade inválida.")
        if any(not isinstance(answer.get(key), str) or not answer[key].strip() for key in ("spontaneous", "detail", "evidence")):
            raise ValueError("Resposta incompleta.")
        if type(answer.get("pauses")) is not int or answer["pauses"] < 0:
            raise ValueError("Contagem de pausas inválida.")
        if type(answer.get("durationMs")) is not int or answer["durationMs"] <= 0:
            raise ValueError("Duração inválida.")
        cleaned.append({key: answer[key] for key in ("stimulus", "seenBefore", "spontaneous", "detail", "evidence", "pauses", "durationMs")})
    return identifier, code, questionnaire, cleaned


def consolidate(source):
    sessions = {}
    skipped = Counter()
    for path in sorted(source.glob("*.json")):
        try:
            session = load_session(path)
            if session is None:
                skipped["ensaio_tecnico"] += 1
                continue
            identifier, code, questionnaire, answers = session
            if identifier in sessions:
                if sessions[identifier] != (code, questionnaire, answers):
                    raise ValueError("Já existe uma exportação diferente para esta sessão.")
                skipped["duplicadas"] += 1
                continue
            sessions[identifier] = (code, questionnaire, answers)
        except (KeyError, OSError, TypeError, ValueError) as error:
            raise ValueError(f"{path.name}: {error}") from error

    counts = {title: dict.fromkeys(FAMILIARITY.values(), 0) for title in CUTS.values()}
    blinded, team = [], []
    for session_id, (code, questionnaire, answers) in sessions.items():
        for answer in answers:
            stimulus, group = answer["stimulus"], FAMILIARITY[answer["seenBefore"]]
            cut = CUTS[stimulus]
            counts[cut][group] += 1
            key = str(uuid5(NAMESPACE_URL, f"clicko:first-view:{session_id}:{stimulus}"))
            if group == "primeira_exibicao":
                blinded.append({"respostaId": key, "relato": answer["spontaneous"]})
            team.append({"respostaId": key, "sessaoId": session_id, "ordem": code, "versaoQuestionario": questionnaire, "corte": cut,
                         "familiaridade": group, "pausas": answer["pauses"], "duracaoMs": answer["durationMs"],
                         "relato": answer["spontaneous"], "detalhe": answer["detail"], "evidencia": answer["evidence"]})
    blinded.sort(key=lambda row: row["respostaId"])
    summary = {"sessoes": len(sessions), "respostasDePrimeiraExibicao": len(blinded), "porCorte": counts,
               "porOrdem": dict(Counter(code for code, _, _ in sessions.values())),
               "porVersaoQuestionario": dict(Counter(version for _, version, _ in sessions.values())), "excluidas": dict(skipped)}
    return {"coleta.json": summary, "leitura-cega.json": blinded, "equipe.json": team}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("respostas", type=Path, help="Pasta com os JSON exportados pelo formulário")
    parser.add_argument("relatorio", type=Path, help="Pasta de saída, separada das respostas originais")
    args = parser.parse_args()
    if not args.respostas.is_dir() or args.respostas.resolve() == args.relatorio.resolve():
        parser.error("Informe uma pasta de respostas existente e uma pasta de saída diferente.")
    try:
        output = consolidate(args.respostas)
    except ValueError as error:
        parser.error(str(error))
    args.relatorio.mkdir(parents=True, exist_ok=True)
    for name, content in output.items():
        (args.relatorio / name).write_text(json.dumps(content, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
