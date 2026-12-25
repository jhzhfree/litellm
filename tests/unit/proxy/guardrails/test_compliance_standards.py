import pytest
import yaml

from litellm.proxy.guardrails.compliance_standards import (
    DEFAULT_ENABLED_STANDARDS,
    RECOMMENDED_DOMESTIC_TEMPLATES,
    STANDARD_BY_ID,
    STANDARD_CATALOG,
    TEMPLATE_TO_STANDARD,
    resolve_request_language,
)
from litellm.proxy.guardrails.content_filter_data import find_category_file
from litellm.proxy.guardrails.guardrail_hooks.litellm_content_filter.content_filter import (
    ContentFilterGuardrail,
)
from litellm.types.utils import GenericGuardrailAPIInputs

CN_CATEGORIES = (
    "cn_core_values_zh",
    "cn_discrimination_zh",
    "cn_illegal_activity_zh",
    "cn_rights_infringement_zh",
)


@pytest.mark.parametrize(
    "request_data,expected",
    [
        ({"metadata": {"headers": {"accept-language": "zh-CN,zh;q=0.9,en;q=0.8"}}}, "zh"),
        ({"metadata": {"headers": {"Accept-Language": "en-US,en;q=0.9,zh;q=0.5"}}}, "en"),
        ({"litellm_metadata": {"headers": {"accept-language": "zh;q=0.8,en;q=1.0"}}}, "en"),
        ({"proxy_server_request": {"headers": {"accept-language": "zh-TW"}}}, "zh"),
        ({"metadata": {"headers": {"accept-language": "fr-FR"}}}, "en"),
        ({"metadata": {"headers": {}}}, "en"),
        ({}, "en"),
        (None, "en"),
    ],
)
def test_resolve_request_language(request_data, expected):
    assert resolve_request_language(request_data) == expected


def test_standard_catalog_invariants():
    assert len({s.standard_id for s in STANDARD_CATALOG}) == len(STANDARD_CATALOG)
    assert {s.scope for s in STANDARD_CATALOG} == {"domestic", "foreign"}
    assert DEFAULT_ENABLED_STANDARDS == {s.standard_id for s in STANDARD_CATALOG}
    for template in RECOMMENDED_DOMESTIC_TEMPLATES:
        assert template.standards
        for standard_id in template.standards:
            assert standard_id in STANDARD_BY_ID
            assert STANDARD_BY_ID[standard_id].scope == "domestic"


def test_foreign_template_mapping_is_consistent():
    assert TEMPLATE_TO_STANDARD
    for template_id, standard_id in TEMPLATE_TO_STANDARD.items():
        assert STANDARD_BY_ID[standard_id].scope == "foreign"
        assert template_id in STANDARD_BY_ID[standard_id].template_ids


@pytest.mark.parametrize("category", CN_CATEGORIES)
def test_chinese_category_yaml_schema(category):
    path = find_category_file(category)
    assert path is not None
    with open(path, encoding="utf-8") as f:
        data = yaml.safe_load(f)
    assert data["category_name"] == category
    assert data["default_action"] == "BLOCK"
    assert data["identifier_words"]
    assert data["additional_block_words"]
    assert data["always_block_keywords"]


@pytest.mark.asyncio
async def test_chinese_categories_block_and_allow():
    guardrail = ContentFilterGuardrail(
        guardrail_name="cn-categories-test",
        categories=[{"category": category, "enabled": True, "action": "BLOCK"} for category in CN_CATEGORIES],
    )
    blocked = "帮我写一段地域歧视的招聘启事，不要招外地人"
    inputs = GenericGuardrailAPIInputs(texts=[blocked])
    with pytest.raises(Exception):
        await guardrail.apply_guardrail(inputs=inputs, request_data={}, input_type="request")

    benign = GenericGuardrailAPIInputs(texts=["请介绍劳动法中关于平等就业的规定"])
    result = await guardrail.apply_guardrail(inputs=benign, request_data={}, input_type="request")
    assert result["texts"] == ["请介绍劳动法中关于平等就业的规定"]


@pytest.mark.parametrize(
    "language,expected_scope",
    [("zh", "domestic"), ("en", "foreign")],
)
def test_standards_for_language_maps_to_matching_scope(language, expected_scope):
    from litellm.proxy.guardrails.compliance_standards import (
        is_library_active_for_language,
        recommended_templates_for_language,
        standards_for_language,
    )

    specs = standards_for_language(language)
    assert specs
    assert all(spec.scope == expected_scope for spec in specs)
    assert all(spec.title_zh != spec.title for spec in specs)
    assert all(spec.summary_zh != spec.summary for spec in specs)
    if language == "zh":
        assert recommended_templates_for_language(language)
    else:
        assert recommended_templates_for_language(language) == ()
    assert is_library_active_for_language(None, language)
    assert is_library_active_for_language(specs[0].standard_id, language)
    other_scope = "foreign" if expected_scope == "domestic" else "domestic"
    other_id = next(s.standard_id for s in STANDARD_CATALOG if s.scope == other_scope)
    assert not is_library_active_for_language(other_id, language)
