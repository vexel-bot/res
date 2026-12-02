"""DEV-only settings; the API never accepts a browser assertion of free billing."""

from typing import Literal

from pydantic import Field, SecretStr, model_validator

from .agents import AgentOutput
from .contracts import StudioContract


class MotionGeminiKey(StudioContract):
    api_key: SecretStr


class MotionGeminiSettings(StudioContract):
    enabled: bool = False
    model: str | None = Field(default=None, max_length=160)


class MotionGeminiCancel(StudioContract):
    request_key: str = Field(min_length=8, max_length=128)


class MotionFreeTierEvidence(StudioContract):
    credential_sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    workspace_id: str
    user_id: str
    model: str
    project_id: str = Field(min_length=3, max_length=120)
    tier: str = Field(pattern=r"^free$")
    billing_disabled: bool
    inference_authorized: bool
    structured_output_verified: bool
    evidence_reference: str = Field(min_length=10, max_length=300)
    verified_at: str
    expires_at: str
    requests_per_minute: int = Field(ge=1, le=10)
    requests_per_day: int = Field(ge=1, le=50)
    max_output_tokens: int = Field(ge=128, le=8000)
    input_tokens_per_minute: int = Field(ge=24000, le=1000000)


class MotionSceneDirection(StudioContract):
    title: str = Field(max_length=120)
    duration_seconds: float = Field(gt=0, le=120)
    description: str = Field(max_length=800)


class MotionCreativeDirection(StudioContract):
    concept: str = Field(max_length=1000)
    narrative: str = Field(max_length=1500)
    scenes: list[MotionSceneDirection] = Field(min_length=1, max_length=12)
    palette: list[str] = Field(min_length=1, max_length=8)
    typography: str = Field(max_length=500)
    motion_and_transitions: str = Field(max_length=1000)
    rhythm: str = Field(max_length=500)
    audio_recommendations: str = Field(max_length=600)


class MotionAgentOutput(AgentOutput):
    """Legacy stored output; new remote plans never use executable commands."""

    direction: MotionCreativeDirection


class MotionPlanIdentity(StudioContract):
    background: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    text_color: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    primary_color: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")
    accent_color: str = Field(pattern=r"^#[0-9a-fA-F]{6}$")


class MotionPlanScene(StudioContract):
    title: str = Field(min_length=1, max_length=80)
    duration_seconds: int = Field(ge=1, le=20, strict=True)
    headline: str = Field(min_length=1, max_length=100)
    supporting_text: str = Field(max_length=160)
    graphic: Literal["circle", "bars", "card"]
    movement: Literal["fade", "rise", "slide"]
    transition: Literal["cut", "fade"]


class MotionCreativePlanV1(StudioContract):
    """Declarative direction only: no commands, geometry, assets, scripts or URLs."""

    concept: str = Field(min_length=1, max_length=500)
    duration_seconds: int = Field(ge=3, le=120, strict=True)
    identity: MotionPlanIdentity
    scenes: list[MotionPlanScene] = Field(min_length=1, max_length=6)
    visual_mode: Literal["standard", "continuous_silent", "editorial_depth_silent"] = "standard"

    @model_validator(mode="after")
    def coherent_duration(self):
        if sum(scene.duration_seconds for scene in self.scenes) != self.duration_seconds:
            raise ValueError("motion_plan_scene_duration_mismatch")
        if any(not scene.headline.strip() or not scene.title.strip() for scene in self.scenes):
            raise ValueError("motion_plan_text_required")
        return self
