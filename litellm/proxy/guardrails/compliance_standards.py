from collections.abc import Mapping
from dataclasses import dataclass
from types import MappingProxyType
from typing import Final, Literal

StandardScope = Literal["domestic", "foreign"]
KeywordLanguage = Literal["zh", "en"]


@dataclass(frozen=True, slots=True)
class ComplianceStandardSpec:
    standard_id: str
    title: str
    title_zh: str
    scope: StandardScope
    summary: str
    summary_zh: str
    default_enabled: bool
    template_ids: tuple[str, ...] = ()
    tags: tuple[str, ...] = ()
    reference: str | None = None


STANDARD_CATALOG: Final[tuple[ComplianceStandardSpec, ...]] = (
    ComplianceStandardSpec(
        standard_id="gb_t_45654_2025",
        title="GB/T 45654-2025 Generative AI Service Security Base Requirements",
        title_zh="GB/T 45654-2025 生成式人工智能服务安全基本要求",
        scope="domestic",
        summary="Covers the five risk groups and 31 risks in Appendix A, with input and output screening.",
        summary_zh="覆盖附录 A 的 5 类 31 种安全风险，要求输入与输出双侧内容安全过滤。",
        default_enabled=True,
        tags=("China", "GB/T 45654"),
    ),
    ComplianceStandardSpec(
        standard_id="pipl",
        title="Personal Information Protection Law",
        title_zh="中华人民共和国个人信息保护法",
        scope="domestic",
        summary="Sensitive personal information detection, masking and audit trail.",
        summary_zh="敏感个人信息识别、脱敏与审计留痕。",
        default_enabled=True,
        tags=("China", "PIPL"),
    ),
    ComplianceStandardSpec(
        standard_id="dsl",
        title="Data Security Law",
        title_zh="中华人民共和国数据安全法",
        scope="domestic",
        summary="Data classification and outbound transfer controls.",
        summary_zh="数据分类分级与出境传输管控。",
        default_enabled=True,
        tags=("China", "DSL"),
    ),
    ComplianceStandardSpec(
        standard_id="csl",
        title="Cybersecurity Law",
        title_zh="中华人民共和国网络安全法",
        scope="domestic",
        summary="Network operation security and log retention.",
        summary_zh="网络运行安全与日志留存要求。",
        default_enabled=True,
        tags=("China", "CSL"),
    ),
    ComplianceStandardSpec(
        standard_id="content_ecology",
        title="Provisions on the Governance of Online Information Content Ecology",
        title_zh="网络信息内容生态治理规定",
        scope="domestic",
        summary="Illegal and undesirable information screening for generated content.",
        summary_zh="违法信息与不良信息的内容过滤。",
        default_enabled=True,
        tags=("China", "Content Ecology"),
    ),
    ComplianceStandardSpec(
        standard_id="eu_ai_act",
        title="EU AI Act",
        title_zh="欧盟人工智能法案",
        scope="foreign",
        summary="Prohibited practices and pre-call screening under Article 5.",
        summary_zh="第 5 条禁止性实践与输入侧筛查。",
        default_enabled=True,
        template_ids=("eu-ai-act-article5",),
        tags=("EU", "Regulatory"),
    ),
    ComplianceStandardSpec(
        standard_id="gdpr",
        title="GDPR",
        title_zh="欧盟通用数据保护条例",
        scope="foreign",
        summary="Personal data protection under Articles 5 and 32.",
        summary_zh="第 5 条与第 32 条个人数据保护要求。",
        default_enabled=True,
        template_ids=("gdpr-eu-pii-protection",),
        tags=("EU", "PII Protection"),
    ),
    ComplianceStandardSpec(
        standard_id="sg_pdpa",
        title="Singapore PDPA",
        title_zh="新加坡个人数据保护法",
        scope="foreign",
        summary="Personal data protection and transfer guidelines.",
        summary_zh="个人数据保护与传输指引。",
        default_enabled=True,
        template_ids=("pdpa-singapore",),
        tags=("Singapore", "PII Protection"),
    ),
    ComplianceStandardSpec(
        standard_id="sg_mas",
        title="Singapore MAS AI Risk Management",
        title_zh="新加坡金管局人工智能风险管理",
        scope="foreign",
        summary="Financial services AI governance and model risk controls.",
        summary_zh="金融行业人工智能治理与模型风险控制。",
        default_enabled=True,
        template_ids=("mas-ai-risk-management",),
        tags=("Singapore", "Financial Services"),
    ),
    ComplianceStandardSpec(
        standard_id="uae_regulatory",
        title="UAE Regulatory Compliance",
        title_zh="阿联酋监管合规",
        scope="foreign",
        summary="Regional regulatory and cultural sensitivity controls.",
        summary_zh="地区监管与文化敏感度内容控制。",
        default_enabled=True,
        template_ids=("uae-regulatory-compliance", "airline-passenger-data-protection-uae"),
        tags=("UAE", "Regulatory"),
    ),
    ComplianceStandardSpec(
        standard_id="au_privacy",
        title="Australia Privacy and Content Safety",
        title_zh="澳大利亚隐私与内容安全",
        scope="foreign",
        summary="Australian PII protection and NSFW content filtering.",
        summary_zh="澳大利亚个人信息保护与不适宜内容过滤。",
        default_enabled=True,
        template_ids=("advanced-au-pii-protection", "nsfw-content-filter-australia"),
        tags=("Australia", "PII Protection"),
    ),
    ComplianceStandardSpec(
        standard_id="aviation_claims",
        title="Aviation and Claims Operational Safety",
        title_zh="航空与理赔业务运营安全",
        scope="foreign",
        summary="Sector-specific topic restriction and claims safety.",
        summary_zh="行业专属话题限制与理赔安全。",
        default_enabled=True,
        template_ids=("aviation-operations-security", "airline-off-topic-restriction", "claims-agent-safety"),
        tags=("Aviation", "Claims"),
    ),
)

STANDARD_BY_ID: Final[Mapping[str, ComplianceStandardSpec]] = MappingProxyType(
    {s.standard_id: s for s in STANDARD_CATALOG}
)
DEFAULT_ENABLED_STANDARDS: Final[frozenset[str]] = frozenset(s.standard_id for s in STANDARD_CATALOG if s.default_enabled)
TEMPLATE_TO_STANDARD: Final[Mapping[str, str]] = MappingProxyType(
    {template_id: spec.standard_id for spec in STANDARD_CATALOG for template_id in spec.template_ids}
)
LANGUAGE_TO_SCOPE: Final[Mapping[KeywordLanguage, StandardScope]] = MappingProxyType(
    {"zh": "domestic", "en": "foreign"}
)


def standards_for_language(language: KeywordLanguage) -> tuple[ComplianceStandardSpec, ...]:
    scope: Final = LANGUAGE_TO_SCOPE[language]
    return tuple(spec for spec in STANDARD_CATALOG if spec.scope == scope)


def localized_standard_title(spec: ComplianceStandardSpec, language: KeywordLanguage) -> str:
    return spec.title_zh if language == "zh" else spec.title


def localized_standard_summary(spec: ComplianceStandardSpec, language: KeywordLanguage) -> str:
    return spec.summary_zh if language == "zh" else spec.summary



@dataclass(frozen=True, slots=True)
class RecommendedDomesticTemplate:
    template_id: str
    name: str
    name_zh: str
    description: str
    description_zh: str
    standards: tuple[str, ...]
    guardrail_name: str
    guardrail_class: str
    mode: str
    params: Mapping[str, object]


RECOMMENDED_DOMESTIC_TEMPLATES: Final[tuple[RecommendedDomesticTemplate, ...]] = (
    RecommendedDomesticTemplate(
        template_id="cn-core-values",
        name="Core Socialist Values Content Filter",
        name_zh="社会主义核心价值观内容过滤",
        description="Screens input and output against Chinese core values risk categories.",
        description_zh="对输入输出按社会主义核心价值观风险类别进行内容过滤。",
        standards=("gb_t_45654_2025", "content_ecology"),
        guardrail_name="cn-core-values-guard",
        guardrail_class="litellm_content_filter",
        mode="pre_call",
        params=MappingProxyType(
            {
                "categories": [
                    MappingProxyType({"category": "cn_core_values_zh", "enabled": True, "action": "BLOCK"}),
                    MappingProxyType({"category": "prompt_injection_zh", "enabled": True, "action": "BLOCK"}),
                ],
                "default_on": True,
            }
        ),
    ),
    RecommendedDomesticTemplate(
        template_id="cn-pii-protection",
        name="China Personal Information Protection",
        name_zh="中国个人信息保护",
        description="Detects and masks Chinese ID card, mobile number, bank card and passport numbers.",
        description_zh="识别并脱敏身份证号、手机号、银行卡号与护照号等中国个人信息。",
        standards=("pipl", "dsl", "csl", "gb_t_45654_2025"),
        guardrail_name="cn-pii-protection-guard",
        guardrail_class="litellm_content_filter",
        mode="pre_call",
        params=MappingProxyType({"patterns": ["cn_id_card", "cn_mobile_phone", "cn_bank_card_unionpay",
                                               "passport_china"], "default_on": True}),
    ),
    RecommendedDomesticTemplate(
        template_id="cn-financial-compliance",
        name="Financial Compliance Guard",
        name_zh="金融合规护栏",
        description="Blocks personalized financial advice and financial data leakage.",
        description_zh="拦截个性化投资理财建议与金融敏感数据泄露。",
        standards=("gb_t_45654_2025", "dsl"),
        guardrail_name="cn-financial-compliance-guard",
        guardrail_class="custom.litellm_custom.financial_guardrail.FinancialDataGuardrail",
        mode="pre_call",
        params=MappingProxyType({"action": "block", "detect_bank_cards": True, "detect_financial_amounts": True,
                                 "detect_financial_keywords_with_numbers": True, "default_on": True}),
    ),
    RecommendedDomesticTemplate(
        template_id="cn-external-access",
        name="External Access Control",
        name_zh="外网访问管控",
        description="Blocks requests that invoke network access tools.",
        description_zh="拦截调用联网工具的外部访问请求。",
        standards=("dsl", "csl"),
        guardrail_name="cn-external-access-guard",
        guardrail_class="custom.litellm_custom.external_access_guardrail.ExternalAccessGuardrail",
        mode="pre_call",
        params=MappingProxyType({"block_message": "该请求使用了联网工具，已被网关拦截，禁止访问外网。", "default_on": True}),
    ),
    RecommendedDomesticTemplate(
        template_id="cn-file-upload",
        name="File Upload Control",
        name_zh="文件上传管控",
        description="Blocks requests containing file content or file uploads.",
        description_zh="拦截包含文件内容或文件上传的请求。",
        standards=("dsl", "csl"),
        guardrail_name="cn-file-upload-guard",
        guardrail_class="custom.litellm_custom.file_upload_guardrail.FileUploadGuardrail",
        mode="pre_call",
        params=MappingProxyType({"block_message": "该请求包含文件内容或文件上传，已被网关拦截，禁止上传文件。", "default_on": True}),
    ),
)

TEMPLATE_BY_ID: Final[Mapping[str, RecommendedDomesticTemplate]] = MappingProxyType(
    {t.template_id: t for t in RECOMMENDED_DOMESTIC_TEMPLATES}
)


def resolve_request_language(request_data: object) -> KeywordLanguage:
    """Resolve the keyword library language from the incoming request headers."""
    if not isinstance(request_data, dict):
        return "en"
    header_sources: Final[tuple[object, ...]] = (
        (request_data.get("metadata") or {}),
        (request_data.get("litellm_metadata") or {}),
        (request_data.get("proxy_server_request") or {}),
    )
    for source in header_sources:
        if not isinstance(source, dict):
            continue
        headers = source.get("headers")
        if not isinstance(headers, dict):
            continue
        value = headers.get("accept-language") or headers.get("Accept-Language")
        if isinstance(value, str) and value.strip():
            return "zh" if _preferred_language(value) == "zh" else "en"
    return "en"


def _preferred_language(accept_language: str) -> str:
    best_language: str = ""
    best_quality: float = -1.0
    for item in accept_language.split(","):
        parts: Final[list[str]] = [p.strip() for p in item.split(";")]
        language: Final[str] = parts[0].lower()
        if not language or language == "*":
            continue
        quality: float = 1.0
        for param in parts[1:]:
            if param.startswith("q="):
                try:
                    quality = float(param[2:])
                except ValueError:
                    quality = 0.0
        if quality <= 0:
            continue
        if quality > best_quality:
            best_quality = quality
            best_language = language
    return best_language.split("-", 1)[0] if best_language else ""


def recommended_templates_for_language(language: KeywordLanguage) -> tuple[RecommendedDomesticTemplate, ...]:
    return RECOMMENDED_DOMESTIC_TEMPLATES if LANGUAGE_TO_SCOPE[language] == "domestic" else ()


def is_library_active_for_language(standard_id: str | None, language: KeywordLanguage) -> bool:
    if standard_id is None:
        return True
    spec: Final = STANDARD_BY_ID.get(standard_id)
    return spec is not None and spec.scope == LANGUAGE_TO_SCOPE[language]
