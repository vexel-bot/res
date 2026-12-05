# Clicko autonomous video-editing benchmark

`video-edit-planner-pt-br-policy.v1.json` freezes the first provider-neutral evaluation of a
multimodal editing planner. Canonical digest:

- `1e07d491e5ad6850e6bb9fcd76ea861e1bdf3f40c53bcb6b5f4440109c20a8ed`.

The suite compares Qwen3-VL 4B and 8B only after their exact model bytes and serving runtime are
pinned. A hosted Gemini video implementation is the planned baseline, but hosted APIs do not
pretend to be open-source artifacts and therefore are not recorded in an artifact inventory.

The planner may emit typed proposals with evidence/timecodes. It may not directly mutate a
`CreativeDocument`, approve its own output, or act as the only quality judge. Missing evidence,
invalid operations, unpinned weights, or an incomplete runtime keep the decision fail-closed.

Motion Canvas, OpenTimelineIO and PySceneDetect are supporting tools rather than planning
models. Their separate inventories let the team evaluate a deterministic motion projection,
timeline interchange and shot-boundary evidence without copying any of them into the domain.

## Busca de materiais por função editorial

`scene-material-search-pt-br.v1.json` guarda seis anotações de trechos observados em Sol, Startups e Volta e dez consultas com gabarito editorial. Um acerto exige que pelo menos um dos trechos úteis apareça entre os cinco primeiros, com minutagem e condição de vínculo. As consultas sem material mostram quando a busca deixa a lacuna aberta. O teste `test_labeled_scene_material_search_keeps_useful_timed_results` exercita a API com as mesmas anotações, sem precisar dos arquivos de mídia.

## Primeira exibição

[O protocolo de Startups e Volta](primeira-exibicao.md) descreve a coleta, o mapa das quatro ordens e os critérios para ler as respostas. [A página local](primeira-exibicao.html) recebe os três MP4 originais em `media/` com os nomes que constam do protocolo. Ela registra o relato espontâneo antes das perguntas sobre a evidência e exporta as respostas em JSON. Os arquivos de vídeo e as respostas ficam fora do repositório.
