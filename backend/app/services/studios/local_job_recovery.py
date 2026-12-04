"""Reconcile interrupted jobs when the isolated local Studio starts."""

from datetime import UTC, datetime

from sqlalchemy import select

from ...config import get_settings
from ...database import SessionLocal
from ...models import StudioGenerationJob
from ...providers.studios.heavy_media_lease import _identity


def recover_interrupted_local_jobs():
    """After a local restart, surface interrupted CPU work as explicitly retryable.

    Never steal from a live worker and never automatically repeat provider work.
    """
    if not get_settings().celery_task_always_eager:
        return
    with SessionLocal() as db:
        rows = db.scalars(
            select(StudioGenerationJob).where(
                StudioGenerationJob.job_type != "external_call",
                StudioGenerationJob.status.in_(["queued", "running", "retrying", "cancel_requested"])
            )
        ).all()
        for job in rows:
            context = job.worker_execution_context or {}
            pid = context.get("processId")
            valid_pid = type(pid) is int and 0 < pid < 2**32
            identity = _identity(pid) if valid_pid else None
            if pid is not None and not valid_pid:
                job.worker_execution_context = {**context, "processId": None}
            instance = context.get("workerInstanceId", "") or ""
            if identity is not None and (
                not instance.startswith(("local-timeline:", "local-studios:")) or instance.endswith(":" + identity)
            ):
                continue
            job.status = "cancelled" if job.status == "cancel_requested" else "failed"
            unknown = (
                (job.result_payload or {}).get("submissionStarted")
                and not (job.result_payload or {}).get("responseKey")
                and not (job.result_payload or {}).get("providerOperationId")
            )
            job.error_code = (
                "craft_agent_interrupted"
                if job.job_type == "craft_ai" and job.request_payload.get("input", {}).get("operation") == "native_tool_session"
                else "editing_submission_outcome_unknown_manual_reconciliation_required"
                if unknown
                else "timeline_interrupted_restart"
                if job.job_type == "timeline_render"
                else "studio_interrupted_restart"
            )
            job.error_message = (
                "O serviço foi reiniciado. Seu projeto está salvo. "
                "Confira o resultado antes de repetir qualquer chamada externa."
            )
            job.finished_at = datetime.now(UTC)
        db.commit()
