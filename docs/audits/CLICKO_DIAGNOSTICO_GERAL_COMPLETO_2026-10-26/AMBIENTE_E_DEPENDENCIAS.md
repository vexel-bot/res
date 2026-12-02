# Ambiente, dependências e variáveis

Somente nomes; nenhum valor de segredo é exportado. Catálogo por AST do Settings e referências do BFF. A existência de uma variável não prova configuração ativa.

| Variável | Papel esperado |
| --- | --- |
| ACCESS_TOKEN_MINUTES | Segredo: somente servidor; nunca publicar valor |
| AI_API_KEY | Segredo: somente servidor; nunca publicar valor |
| AI_BASE_URL | Configuração; consultar Settings/consumidor |
| AI_EMBEDDING_MODEL | Configuração; consultar Settings/consumidor |
| AI_MODEL | Configuração; consultar Settings/consumidor |
| APP_URL | Configuração; consultar Settings/consumidor |
| AUTH_DEV_EXPOSE_TOKENS | Segredo: somente servidor; nunca publicar valor |
| AUTH_EMAIL_VERIFICATION_REQUIRED | Configuração; consultar Settings/consumidor |
| BRANDFETCH_CLIENT_ID | Configuração; consultar Settings/consumidor |
| CELERY_TASK_ALWAYS_EAGER | Configuração; consultar Settings/consumidor |
| CLICKO_CONVERSATIONS_DIR | Configuração; consultar Settings/consumidor |
| CLICKO_CRAFT_CPUS | Configuração; consultar Settings/consumidor |
| CLICKO_CRAFT_MEMORY | Configuração; consultar Settings/consumidor |
| CLICKO_CRAFT_RUNTIME_IMAGE | Configuração; consultar Settings/consumidor |
| CLICKO_DEV_AUTH_BYPASS | Configuração; consultar Settings/consumidor |
| CLICKO_DEV_AUTH_BYPASS_PROFILE | Configuração; consultar Settings/consumidor |
| CLICKO_DEV_MODE | Configuração; consultar Settings/consumidor |
| CLICKO_GOVERNANCE_DATA_FILE | Configuração; consultar Settings/consumidor |
| CLICKO_INTERNAL_ACCESS_WORKSPACE_IDS | Configuração; consultar Settings/consumidor |
| CLICKO_KLIC_DATA_FILE | Configuração; consultar Settings/consumidor |
| CLICKO_KOKORO_MODEL_DIGEST_SHA256 | Configuração; consultar Settings/consumidor |
| CLICKO_KOKORO_MODEL_REVISION | Configuração; consultar Settings/consumidor |
| CLICKO_LOCAL_DATA_DIR | Configuração; consultar Settings/consumidor |
| CLICKO_LOCAL_REQUIRE_LOGIN | Configuração; consultar Settings/consumidor |
| CLICKO_LOCAL_STUDIO_PORT | Configuração; consultar Settings/consumidor |
| CLICKO_MOTION_GEMINI_EXPERIMENTAL | Configuração; consultar Settings/consumidor |
| CLICKO_MOTION_GEMINI_FREE_TIER_EVIDENCE_FILE | Configuração; consultar Settings/consumidor |
| CLICKO_NODE_OUTBOUND_ENABLED | Configuração; consultar Settings/consumidor |
| CLICKO_RADAR_DATA_FILE | Configuração; consultar Settings/consumidor |
| CLICKO_SOCIAL_DATA_FILE | Configuração; consultar Settings/consumidor |
| CLICKO_STUDIOS_AUTOSTART | Configuração; consultar Settings/consumidor |
| CLICKO_STUDIOS_BRIDGE_SECRET | Segredo: somente servidor; nunca publicar valor |
| CLICKO_STUDIOS_DATA_DIR | Configuração; consultar Settings/consumidor |
| CLICKO_STUDIOS_ORIGIN | Configuração; consultar Settings/consumidor |
| CLICKO_TEST_CONCURRENCY | Configuração; consultar Settings/consumidor |
| CORS_ORIGINS | Configuração; consultar Settings/consumidor |
| DATABASE_URL | Configuração; consultar Settings/consumidor |
| DISABLE_HMR | Configuração; consultar Settings/consumidor |
| ENVIRONMENT | Configuração; consultar Settings/consumidor |
| FFMPEG_PATH | Configuração; consultar Settings/consumidor |
| FFMPEG_TIMEOUT_SECONDS | Configuração; consultar Settings/consumidor |
| FFPROBE_PATH | Configuração; consultar Settings/consumidor |
| FFPROBE_TIMEOUT_SECONDS | Configuração; consultar Settings/consumidor |
| GEMINI_API_KEY | Segredo: somente servidor; nunca publicar valor |
| GEMINI_API_KEY_1 | Segredo: somente servidor; nunca publicar valor |
| GEMINI_API_KEY_2 | Segredo: somente servidor; nunca publicar valor |
| GEMINI_MAX_EXTERNAL_SPEND_USD | Configuração; consultar Settings/consumidor |
| GEMINI_OUTBOUND_ENABLED | Configuração; consultar Settings/consumidor |
| GEMINI_VIDEO_GENERATION_ENABLED | Configuração; consultar Settings/consumidor |
| GOOGLE_API_KEY | Segredo: somente servidor; nunca publicar valor |
| GOOGLE_CLIENT_ID | Configuração; consultar Settings/consumidor |
| GOOGLE_CLIENT_SECRET | Segredo: somente servidor; nunca publicar valor |
| GOOGLE_CLOUD_PROJECT | Configuração; consultar Settings/consumidor |
| GOOGLE_CLOUD_TTS_API_ENDPOINT | Configuração; consultar Settings/consumidor |
| GOOGLE_FONTS_API_KEY | Segredo: somente servidor; nunca publicar valor |
| GOOGLE_GENAI_USE_VERTEXAI | Configuração; consultar Settings/consumidor |
| GOOGLE_REDIRECT_URI | Configuração; consultar Settings/consumidor |
| HF_HUB_OFFLINE | Configuração; consultar Settings/consumidor |
| HYPERFRAMES_CLI_PATH | Configuração; consultar Settings/consumidor |
| HYPERFRAMES_ENABLED | Configuração; consultar Settings/consumidor |
| HYPERFRAMES_LOCAL_QUALIFICATION_ENABLED | Configuração; consultar Settings/consumidor |
| HYPERFRAMES_NODE_PATH | Configuração; consultar Settings/consumidor |
| HYPERFRAMES_TIMEOUT_SECONDS | Configuração; consultar Settings/consumidor |
| IDENTITY_DELETION_EXECUTION_ENABLED | Configuração; consultar Settings/consumidor |
| KLIC_CHAT_MODEL | Configuração; consultar Settings/consumidor |
| KLIC_GOOGLE_TTS_ENABLED | Configuração; consultar Settings/consumidor |
| KLIC_TRANSCRIPTION_MODEL | Configuração; consultar Settings/consumidor |
| LINKEDIN_API_VERSION | Configuração; consultar Settings/consumidor |
| LINKEDIN_CLIENT_ID | Configuração; consultar Settings/consumidor |
| LINKEDIN_CLIENT_SECRET | Segredo: somente servidor; nunca publicar valor |
| LINKEDIN_REDIRECT_URI | Configuração; consultar Settings/consumidor |
| LINKEDIN_SCOPES | Configuração; consultar Settings/consumidor |
| MAX_EXTERNAL_TEXT_CHARS | Configuração; consultar Settings/consumidor |
| META_APP_ID | Configuração; consultar Settings/consumidor |
| META_APP_SECRET | Segredo: somente servidor; nunca publicar valor |
| META_CLIENT_ID | Configuração; consultar Settings/consumidor |
| META_CLIENT_SECRET | Segredo: somente servidor; nunca publicar valor |
| META_GRAPH_VERSION | Configuração; consultar Settings/consumidor |
| META_REDIRECT_URI | Configuração; consultar Settings/consumidor |
| MOTION_CANVAS_ENABLED | Configuração; consultar Settings/consumidor |
| MOTION_CANVAS_NODE_PATH | Configuração; consultar Settings/consumidor |
| MOTION_CANVAS_TIMEOUT_SECONDS | Configuração; consultar Settings/consumidor |
| NODE_ENV | Configuração; consultar Settings/consumidor |
| OBJECT_STORAGE_ACCESS_KEY | Segredo: somente servidor; nunca publicar valor |
| OBJECT_STORAGE_BACKEND | Configuração; consultar Settings/consumidor |
| OBJECT_STORAGE_BUCKET | Configuração; consultar Settings/consumidor |
| OBJECT_STORAGE_ENDPOINT_URL | Configuração; consultar Settings/consumidor |
| OBJECT_STORAGE_REGION | Configuração; consultar Settings/consumidor |
| OBJECT_STORAGE_SECRET_KEY | Segredo: somente servidor; nunca publicar valor |
| OBJECT_STORAGE_SIGNED_URL_SECONDS | Configuração; consultar Settings/consumidor |
| OPENAI_API_KEY | Segredo: somente servidor; nunca publicar valor |
| OPENAI_MAX_EXTERNAL_SPEND_USD | Configuração; consultar Settings/consumidor |
| OPENAI_OUTBOUND_ENABLED | Configuração; consultar Settings/consumidor |
| OPENAI_VIDEO_GENERATION_ENABLED | Configuração; consultar Settings/consumidor |
| PEXELS_API_KEY | Segredo: somente servidor; nunca publicar valor |
| PINTEREST_APP_ID | Configuração; consultar Settings/consumidor |
| PINTEREST_APP_SECRET | Segredo: somente servidor; nunca publicar valor |
| PINTEREST_REDIRECT_URI | Configuração; consultar Settings/consumidor |
| PINTEREST_SCOPES | Configuração; consultar Settings/consumidor |
| PORT | Configuração; consultar Settings/consumidor |
| PUBLIC_APP_URL | Configuração; consultar Settings/consumidor |
| RADAR_CONTEXTUAL_V2_ENABLED | Configuração; consultar Settings/consumidor |
| RADAR_CONTEXTUAL_V2_SHADOW_MODE | Configuração; consultar Settings/consumidor |
| RADAR_PINTEREST_ACCESS_TOKEN | Segredo: somente servidor; nunca publicar valor |
| RATE_LIMIT_AUTH_REQUESTS | Configuração; consultar Settings/consumidor |
| RATE_LIMIT_INTENSIVE_REQUESTS | Configuração; consultar Settings/consumidor |
| RATE_LIMIT_REQUESTS | Configuração; consultar Settings/consumidor |
| RATE_LIMIT_UPLOAD_REQUESTS | Configuração; consultar Settings/consumidor |
| RATE_LIMIT_WINDOW_SECONDS | Configuração; consultar Settings/consumidor |
| REDIS_URL | Configuração; consultar Settings/consumidor |
| REMOTION_ENABLED | Configuração; consultar Settings/consumidor |
| REMOTION_NATIVE_ENABLED | Configuração; consultar Settings/consumidor |
| REMOTION_NODE_PATH | Configuração; consultar Settings/consumidor |
| REMOTION_TIMEOUT_SECONDS | Configuração; consultar Settings/consumidor |
| SECRET_KEY | Segredo: somente servidor; nunca publicar valor |
| SOCIAL_ALLOW_SINGLE_INSTANCE_STORE | Configuração; consultar Settings/consumidor |
| SOCIAL_DATABASE_SSL | Configuração; consultar Settings/consumidor |
| SOCIAL_DATABASE_URL | Configuração; consultar Settings/consumidor |
| SOCIAL_STORAGE_DRIVER | Configuração; consultar Settings/consumidor |
| SOCIAL_TOKEN_ENCRYPTION_KEY | Segredo: somente servidor; nunca publicar valor |
| SOCIAL_TOKEN_ENCRYPTION_PREVIOUS_KEYS | Segredo: somente servidor; nunca publicar valor |
| STORAGE_PATH | Configuração; consultar Settings/consumidor |
| STRIPE_MANAGED_OPERATION_PRICE_ID | Configuração; consultar Settings/consumidor |
| STRIPE_PRICE_BUSINESS | Configuração; consultar Settings/consumidor |
| STRIPE_PRICE_BUSINESS_ANNUAL | Configuração; consultar Settings/consumidor |
| STRIPE_PRICE_ENTERPRISE | Configuração; consultar Settings/consumidor |
| STRIPE_PRICE_ENTERPRISE_ANNUAL | Configuração; consultar Settings/consumidor |
| STRIPE_PRICE_SOLO | Configuração; consultar Settings/consumidor |
| STRIPE_PRICE_SOLO_ANNUAL | Configuração; consultar Settings/consumidor |
| STRIPE_PRICE_TEAM | Configuração; consultar Settings/consumidor |
| STRIPE_PRICE_TEAM_ANNUAL | Configuração; consultar Settings/consumidor |
| STRIPE_SECRET_KEY | Segredo: somente servidor; nunca publicar valor |
| STRIPE_TEST_CHECKOUT | Configuração; consultar Settings/consumidor |
| STRIPE_WEBHOOK_SECRET | Segredo: somente servidor; nunca publicar valor |
| STUDIO_ACOUSTIC_PROMOTION_HMAC_SECRET | Segredo: somente servidor; nunca publicar valor |
| STUDIO_ACOUSTIC_PROMOTION_KEY_ID | Segredo: somente servidor; nunca publicar valor |
| STUDIO_ALIGHT_ADB_PATH | Configuração; consultar Settings/consumidor |
| STUDIO_ALIGHT_EXECUTION_MODE | Configuração; consultar Settings/consumidor |
| STUDIO_ALIGHT_MOTION_ENABLED | Configuração; consultar Settings/consumidor |
| STUDIO_ALIGHT_PROFILE_PATH | Configuração; consultar Settings/consumidor |
| STUDIO_ALIGHT_WORKER_TIMEOUT_SECONDS | Configuração; consultar Settings/consumidor |
| STUDIO_BACKGROUND_REMOVAL_ENABLED | Configuração; consultar Settings/consumidor |
| STUDIO_BACKGROUND_REMOVAL_MODEL_PATH | Configuração; consultar Settings/consumidor |
| STUDIO_BACKGROUND_REMOVAL_MODEL_SHA256 | Configuração; consultar Settings/consumidor |
| STUDIO_BACKGROUND_REMOVAL_PYTHON_PATH | Configuração; consultar Settings/consumidor |
| STUDIO_CRAFT_EFFECTCRAFT_BINARY | Configuração; consultar Settings/consumidor |
| STUDIO_CRAFT_FILMCRAFT_BINARY | Configuração; consultar Settings/consumidor |
| STUDIO_CRAFT_MAX_UPLOAD_BYTES | Configuração; consultar Settings/consumidor |
| STUDIO_CRAFT_PHOTOCRAFT_BINARY | Configuração; consultar Settings/consumidor |
| STUDIO_CRAFT_TIMEOUT_SECONDS | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_AI_BASE_URL | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_AI_IMAGE_PROVIDER | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_AI_INPUT_USD_PER_MILLION | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_AI_MAX_OUTPUT_TOKENS | Segredo: somente servidor; nunca publicar valor |
| STUDIO_EDITING_AI_MAX_PROMPT_CHARS | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_AI_MINIMUM_RESERVATION_USD | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_AI_MODEL | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_AI_OUTPUT_USD_PER_MILLION | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_AI_PLANNING_PROVIDER | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_AI_PRICE_VERSION | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_AI_PRODUCTION_KEY | Segredo: somente servidor; nunca publicar valor |
| STUDIO_EDITING_AI_PROVIDER | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_AI_TEST_BUDGET_USD | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_AI_TEST_KEY | Segredo: somente servidor; nunca publicar valor |
| STUDIO_EDITING_AI_VIDEO_PROVIDER | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_ESTIMATED_CENTS_PER_MINUTE | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_INFRASTRUCTURE_RESERVE_CENTS | Configuração; consultar Settings/consumidor |
| STUDIO_EDITING_MONTHLY_BUDGET_CENTS | Configuração; consultar Settings/consumidor |
| STUDIO_EDITORIAL_MOTION_PROVIDER | Configuração; consultar Settings/consumidor |
| STUDIO_EXTERNAL_MODEL_MONTHLY_BUDGETS | Configuração; consultar Settings/consumidor |
| STUDIO_EXTERNAL_MONTHLY_BUDGET_USD | Configuração; consultar Settings/consumidor |
| STUDIO_EXTERNAL_USER_MONTHLY_BUDGET_USD | Configuração; consultar Settings/consumidor |
| STUDIO_EXTERNAL_WORKSPACE_MONTHLY_BUDGET_USD | Configuração; consultar Settings/consumidor |
| STUDIO_GEMINI_ENABLED | Configuração; consultar Settings/consumidor |
| STUDIO_GEMINI_IMAGE_MODEL | Configuração; consultar Settings/consumidor |
| STUDIO_GEMINI_IMAGE_RESERVATION_USD | Configuração; consultar Settings/consumidor |
| STUDIO_GEMINI_INPUT_USD_PER_MILLION | Configuração; consultar Settings/consumidor |
| STUDIO_GEMINI_OUTPUT_USD_PER_MILLION | Configuração; consultar Settings/consumidor |
| STUDIO_GEMINI_PLANNING_MODEL | Configuração; consultar Settings/consumidor |
| STUDIO_GEMINI_PRODUCTION_KEY | Segredo: somente servidor; nunca publicar valor |
| STUDIO_GEMINI_TEST_BUDGET_USD | Configuração; consultar Settings/consumidor |
| STUDIO_GEMINI_TEST_KEY | Segredo: somente servidor; nunca publicar valor |
| STUDIO_GEMINI_VIDEO_MODEL | Configuração; consultar Settings/consumidor |
| STUDIO_ISOLATED_QUEUES_ENABLED | Configuração; consultar Settings/consumidor |
| STUDIO_LLM_CREDENTIAL_KEY | Segredo: somente servidor; nunca publicar valor |
| STUDIO_LOCAL_DIFFUSION_ENABLED | Configuração; consultar Settings/consumidor |
| STUDIO_LOCAL_DIFFUSION_TOKEN | Segredo: somente servidor; nunca publicar valor |
| STUDIO_LOCAL_DIFFUSION_URL | Configuração; consultar Settings/consumidor |
| STUDIO_LOCAL_VLM_INSPECTION_ENABLED | Configuração; consultar Settings/consumidor |
| STUDIO_LOCAL_VLM_PYTHON_PATH | Configuração; consultar Settings/consumidor |
| STUDIO_LONGCAT_AVATAR_ENABLED | Configuração; consultar Settings/consumidor |
| STUDIO_LONGCAT_AVATAR_TOKEN | Segredo: somente servidor; nunca publicar valor |
| STUDIO_LONGCAT_AVATAR_URL | Configuração; consultar Settings/consumidor |
| STUDIO_NODE_OUTBOUND_ENABLED | Configuração; consultar Settings/consumidor |
| STUDIO_NODE_TARIFFS | Configuração; consultar Settings/consumidor |
| STUDIO_PRODUCTION_TEST_BUDGET_USD | Configuração; consultar Settings/consumidor |
| STUDIO_RESOURCE_HOSTS | Configuração; consultar Settings/consumidor |
| STUDIO_RUNWAY_ENABLED | Configuração; consultar Settings/consumidor |
| STUDIO_RUNWAY_OUTPUT_HOSTS | Configuração; consultar Settings/consumidor |
| STUDIO_RUNWAY_PRODUCTION_KEY | Segredo: somente servidor; nunca publicar valor |
| STUDIO_RUNWAY_TEST_BUDGET_USD | Configuração; consultar Settings/consumidor |
| STUDIO_RUNWAY_TEST_KEY | Segredo: somente servidor; nunca publicar valor |
| STUDIO_UGC_FONT_PATH | Configuração; consultar Settings/consumidor |
| STUDIO_VISUAL_QUALITY_INDICATOR_ENABLED | Configuração; consultar Settings/consumidor |
| STUDIO_WORKER_CAPABILITY | Configuração; consultar Settings/consumidor |
| STUDIO_WORKER_IMAGE_DIGEST | Configuração; consultar Settings/consumidor |
| STUDIO_WORKER_INSTANCE_ID | Configuração; consultar Settings/consumidor |
| STUDIO_WORKER_MANIFEST_PATH | Configuração; consultar Settings/consumidor |
| THREADS_APP_ID | Configuração; consultar Settings/consumidor |
| THREADS_APP_SECRET | Segredo: somente servidor; nunca publicar valor |
| THREADS_GRAPH_VERSION | Configuração; consultar Settings/consumidor |
| THREADS_REDIRECT_URI | Configuração; consultar Settings/consumidor |
| THREADS_SCOPES | Configuração; consultar Settings/consumidor |
| TIKTOK_CLIENT_KEY | Segredo: somente servidor; nunca publicar valor |
| TIKTOK_CLIENT_SECRET | Segredo: somente servidor; nunca publicar valor |
| TIKTOK_REDIRECT_URI | Configuração; consultar Settings/consumidor |
| USERPROFILE | Configuração; consultar Settings/consumidor |
| X_CLIENT_ID | Configuração; consultar Settings/consumidor |
| X_CLIENT_SECRET | Segredo: somente servidor; nunca publicar valor |
| X_REDIRECT_URI | Configuração; consultar Settings/consumidor |
| X_SCOPES | Configuração; consultar Settings/consumidor |
| YOUTUBE_API_KEY | Segredo: somente servidor; nunca publicar valor |

## Dependências diretas Node

| Pacote | Faixa declarada | Grupo |
| --- | --- | --- |
| @google-cloud/text-to-speech | ^7.0.0 | dependencies |
| @google/genai | ^2.4.0 | dependencies |
| @tailwindcss/vite | ^4.1.14 | dependencies |
| @vitejs/plugin-react | ^5.0.4 | dependencies |
| dotenv | ^17.2.3 | dependencies |
| exceljs | ^4.4.0 | dependencies |
| express | ^4.21.2 | dependencies |
| fflate | ^0.8.3 | dependencies |
| lucide-react | ^0.546.0 | dependencies |
| mammoth | ^1.12.2 | dependencies |
| openapi-fetch | ^0.17.0 | dependencies |
| pdf-parse | ^2.4.5 | dependencies |
| pg | ^8.23.0 | dependencies |
| react | ^19.0.1 | dependencies |
| react-dom | ^19.0.1 | dependencies |
| react-markdown | ^10.1.0 | dependencies |
| remark-gfm | ^4.0.1 | dependencies |
| sharp | ^0.35.5 | dependencies |
| simple-icons | ^16.28.0 | dependencies |
| vite | ^6.4.4 | dependencies |
| @playwright/test | ^1.63.0 | devDependencies |
| @types/express | ^4.17.21 | devDependencies |
| @types/node | ^22.14.0 | devDependencies |
| @types/pg | ^8.23.1 | devDependencies |
| esbuild | ^0.25.0 | devDependencies |
| tailwindcss | ^4.1.14 | devDependencies |
| tsx | ^4.21.0 | devDependencies |
| typescript | ~5.8.2 | devDependencies |

## Dependências Python declaradas

```text
fastapi==0.129.0
uvicorn[standard]==0.40.0
SQLAlchemy==2.0.47
psycopg[binary]==3.3.2
alembic==1.18.3
pydantic-settings==2.12.0
PyJWT==2.10.1
bcrypt==5.0.0
email-validator==2.3.0
httpx==0.28.1
celery[redis]==5.6.2
redis==6.4.0
feedparser==6.0.12
python-multipart==0.0.20
pgvector==0.5.0
Pillow==12.3.0
fonttools==4.61.1
regex==2026.1.15
Brotli==1.1.0
resvg-py==0.5.0
defusedxml==0.7.1
boto3==1.43.78
jsonschema==4.25.1
cryptography==46.0.5

```

`pip check` aprovado. Auditor de vulnerabilidades Python não instalado; não foi instalado nesta auditoria. `npm audit --json` encontrou body-parser HIGH; ver SEC-01. Não confundir consistência de requisitos com ausência de CVEs.

