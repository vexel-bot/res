from typing import Annotated, Literal

from pydantic import UUID4, Field, StringConstraints, model_validator

from .contracts import SHA256_PATTERN, StudioContract
from .video_assembly import VideoAssembly
from .video_direction import SceneCue

EditorialRole = Literal["contexto", "acao", "comparacao", "consequencia", "revelacao", "retorno"]
EvidenceClock = Literal["source", "cut"]
ReviewDecision = Literal["preserve", "reconsider", "insufficient"]


class SceneEvidenceWindow(StudioContract):
    asset_id: str = Field(min_length=1, max_length=128)
    start_ms: int = Field(ge=0)
    end_ms: int = Field(gt=0)

    @model_validator(mode="after")
    def validate_window(self):
        if not 0 < self.end_ms - self.start_ms <= 30_000:
            raise ValueError("sequence_invalid_window")
        return self


class SceneEvidence(SceneEvidenceWindow):
    checksum: str = Field(pattern=SHA256_PATTERN)


class ScriptExcerptRef(StudioContract):
    id: UUID4
    version: int = Field(ge=1)


class ScriptExcerptText(StudioContract):
    id: UUID4
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)]


class ScriptExcerpt(ScriptExcerptText):
    version: int = Field(ge=1)


class SceneScript(StudioContract):
    schema_version: Literal[1] = 1
    items: list[ScriptExcerpt] = Field(default_factory=list, max_length=100)


class SaveScriptExcerpt(StudioContract):
    expected_revision: int = Field(ge=1)
    excerpt: ScriptExcerptText


class AssemblyDraft(StudioContract):
    schema_version: Literal[1] = 1
    assembly: VideoAssembly
    cues: list[SceneCue] = Field(default_factory=list, max_length=300)
    checksums: dict[str, str]


class SaveAssemblyDraft(StudioContract):
    expected_revision: int = Field(ge=1)
    assembly: VideoAssembly
    cues: list[SceneCue] = Field(default_factory=list, max_length=300)


class SceneCardDraft(StudioContract):
    id: UUID4
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    discovery: str = Field(default="", max_length=1000)
    visual_proof: str = Field(default="", max_length=1000)
    direction: str = Field(default="", max_length=1000)
    editorial_role: EditorialRole | None = None
    material_gap: str = Field(default="", max_length=500)
    evidence_clock: EvidenceClock = "source"


class SceneCardInput(SceneCardDraft):
    evidence: SceneEvidenceWindow | None = None
    script: ScriptExcerptRef | None = None


class SceneCard(SceneCardDraft):
    evidence: SceneEvidence | None = None
    script: ScriptExcerpt | None = None


class SceneCards(StudioContract):
    schema_version: Literal[1] = 1
    items: list[SceneCard] = Field(default_factory=list, max_length=100)


class SaveSceneCard(StudioContract):
    expected_revision: int = Field(ge=1)
    card: SceneCardInput
    attach_from_library: bool = False
    candidate_checksum: str | None = Field(default=None, pattern=SHA256_PATTERN)


class SceneScreenText(StudioContract):
    start_ms: int = Field(ge=0)
    end_ms: int = Field(gt=0)
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class SaveSceneReview(StudioContract):
    id: UUID4
    expected_revision: int = Field(ge=1)
    evidence: SceneEvidence
    clock: EvidenceClock = "source"
    screen_text: list[SceneScreenText] = Field(default_factory=list, max_length=100)
    observation: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)] = ""
    decision: ReviewDecision | None = None

    @model_validator(mode="after")
    def validate_review(self):
        if not self.screen_text and not self.observation and self.decision is None:
            raise ValueError("scene_review_empty")
        if any(not self.evidence.start_ms <= note.start_ms < note.end_ms <= self.evidence.end_ms
               for note in self.screen_text):
            raise ValueError("scene_review_annotation_outside_window")
        return self


class VideoPlanningPatch(StudioContract):
    scene_cards: SceneCards | None = None
    scene_script: SceneScript | None = None
    assembly_draft: AssemblyDraft | None = None
