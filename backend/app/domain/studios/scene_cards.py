from typing import Annotated, Literal

from pydantic import UUID4, Field, HttpUrl, StringConstraints, model_validator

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


class SceneReferenceOrigin(StudioContract):
    provider: Literal["wikimedia_commons"] = "wikimedia_commons"
    author: Annotated[str, StringConstraints(max_length=200)] = ""
    license: Annotated[str, StringConstraints(max_length=120)] = ""
    license_url: HttpUrl | None = None


class SearchSceneReferences(StudioContract):
    gap: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
    role: EditorialRole | None = None
    terms: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)] | None = None


class SceneExternalReference(StudioContract):
    id: UUID4
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    url: HttpUrl
    usage: Literal["reference_only", "pending", "permission_noted"]
    usage_note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ""
    origin: SceneReferenceOrigin | None = None

    @model_validator(mode="after")
    def validate_usage(self):
        if self.url.username is not None or self.url.password is not None:
            raise ValueError("scene_reference_url_credentials")
        if self.origin and self.origin.license_url and (self.origin.license_url.username or self.origin.license_url.password):
            raise ValueError("scene_reference_url_credentials")
        if self.usage == "permission_noted" and not self.usage_note:
            raise ValueError("scene_reference_usage_note_required")
        return self


class SceneAlternativeInput(StudioContract):
    id: UUID4
    evidence: SceneEvidence
    clock: EvidenceClock = "source"
    role: EditorialRole | None = None
    shows: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ""
    missing: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ""


class SceneAlternative(SceneAlternativeInput):
    title: str
    provenance: str | None = None


class SceneReadingWindow(StudioContract):
    start_ms: int = Field(ge=0)
    end_ms: int = Field(gt=0)


class SceneShotInput(StudioContract):
    id: UUID4
    alternative_id: UUID4
    start_ms: int = Field(ge=0)
    end_ms: int = Field(gt=0)
    role: EditorialRole
    visible_state: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ""
    reading_window: SceneReadingWindow | None = None
    cue: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ""

    @model_validator(mode="after")
    def validate_ranges(self):
        if not 0 < self.end_ms - self.start_ms <= 30_000:
            raise ValueError("scene_shot_invalid_window")
        if self.reading_window and not self.start_ms <= self.reading_window.start_ms < self.reading_window.end_ms <= self.end_ms:
            raise ValueError("scene_shot_invalid_reading_window")
        return self


class SceneShotSource(StudioContract):
    evidence: SceneEvidence
    clock: EvidenceClock
    title: str


class SceneShot(SceneShotInput):
    source: SceneShotSource


class SaveSceneShot(SceneShotInput):
    expected_evidence: SceneEvidence
    expected_clock: EvidenceClock


class SaveSceneCoverage(StudioContract):
    expected_revision: int = Field(ge=1)
    shots: list[SaveSceneShot] = Field(default_factory=list, max_length=12)

    @model_validator(mode="after")
    def validate_shots(self):
        if len({shot.id for shot in self.shots}) != len(self.shots):
            raise ValueError("scene_shot_duplicate_id")
        return self


class ImportSceneReference(StudioContract):
    expected_revision: int = Field(ge=1)


class SceneCardDraft(StudioContract):
    id: UUID4
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    discovery: str = Field(default="", max_length=1000)
    visual_proof: str = Field(default="", max_length=1000)
    direction: str = Field(default="", max_length=1000)
    editorial_role: EditorialRole | None = None
    material_gap: str = Field(default="", max_length=500)
    evidence_clock: EvidenceClock = "source"
    external_references: list[SceneExternalReference] = Field(default_factory=list, max_length=12)
    visual_anchor: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = ""

    @model_validator(mode="after")
    def validate_references(self):
        if len({item.id for item in self.external_references}) != len(self.external_references):
            raise ValueError("scene_reference_duplicate_id")
        return self


class SceneCardInput(SceneCardDraft):
    evidence: SceneEvidenceWindow | None = None
    script: ScriptExcerptRef | None = None
    alternatives: list[SceneAlternativeInput] = Field(default_factory=list, max_length=6)

    @model_validator(mode="after")
    def validate_alternatives(self):
        if len({item.id for item in self.alternatives}) != len(self.alternatives):
            raise ValueError("scene_alternative_duplicate_id")
        return self


class SceneCard(SceneCardDraft):
    evidence: SceneEvidence | None = None
    script: ScriptExcerpt | None = None
    alternatives: list[SceneAlternative] = Field(default_factory=list, max_length=6)
    shots: list[SceneShot] = Field(default_factory=list, max_length=12)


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


class SceneReviewMoment(StudioContract):
    id: UUID4
    at_ms: int = Field(ge=0)
    kind: Literal["cue", "proof", "turn", "return"]
    description: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class SaveSceneReview(StudioContract):
    id: UUID4
    expected_revision: int = Field(ge=1)
    evidence: SceneEvidence
    clock: EvidenceClock = "source"
    screen_text: list[SceneScreenText] = Field(default_factory=list, max_length=100)
    moments: list[SceneReviewMoment] = Field(default_factory=list, max_length=30)
    observation: Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)] = ""
    decision: ReviewDecision | None = None

    @model_validator(mode="after")
    def validate_review(self):
        if not self.screen_text and not self.moments and not self.observation and self.decision is None:
            raise ValueError("scene_review_empty")
        if any(not self.evidence.start_ms <= note.start_ms < note.end_ms <= self.evidence.end_ms
               for note in self.screen_text):
            raise ValueError("scene_review_annotation_outside_window")
        if any(not self.evidence.start_ms <= moment.at_ms <= self.evidence.end_ms for moment in self.moments):
            raise ValueError("scene_review_moment_outside_window")
        if len({moment.id for moment in self.moments}) != len(self.moments):
            raise ValueError("scene_review_moment_duplicate_id")
        self.moments.sort(key=lambda moment: moment.at_ms)
        return self


class VideoPlanningPatch(StudioContract):
    scene_cards: SceneCards | None = None
    scene_script: SceneScript | None = None
    assembly_draft: AssemblyDraft | None = None
