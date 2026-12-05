from typing import Annotated, Literal

from pydantic import UUID4, Field, StringConstraints, model_validator

from .contracts import SHA256_PATTERN, StudioContract

EditorialRole = Literal["contexto", "acao", "comparacao", "consequencia", "revelacao", "retorno"]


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


class SceneCardDraft(StudioContract):
    id: UUID4
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    discovery: str = Field(default="", max_length=1000)
    visual_proof: str = Field(default="", max_length=1000)
    direction: str = Field(default="", max_length=1000)
    editorial_role: EditorialRole | None = None
    material_gap: str = Field(default="", max_length=500)


class SceneCardInput(SceneCardDraft):
    evidence: SceneEvidenceWindow | None = None


class SceneCard(SceneCardDraft):
    evidence: SceneEvidence | None = None


class SceneCards(StudioContract):
    schema_version: Literal[1] = 1
    items: list[SceneCard] = Field(default_factory=list, max_length=100)


class SaveSceneCard(StudioContract):
    expected_revision: int = Field(ge=1)
    card: SceneCardInput
    attach_from_library: bool = False
    candidate_checksum: str | None = Field(default=None, pattern=SHA256_PATTERN)
