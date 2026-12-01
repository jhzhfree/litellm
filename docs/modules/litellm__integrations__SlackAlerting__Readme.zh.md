# LiteLLM 网关的 Slack 告警

本文件夹包含 LiteLLM 网关的 Slack 告警集成。

## 文件夹结构

- `slack_alerting.py`：处理发送不同类型告警的主文件
- `batching_handler.py`：处理批处理并向 Slack 发送 Httpx Post 请求。告警每 10 秒发送一次，或在事件数超过 X 时发送。这样做是为了确保 litellm 在高流量下仍有良好性能
- `types.py`：包含 AlertType 枚举，用于定义可发送到 Slack 的不同告警类型
- `utils.py`：包含专门用于 Slack 告警的通用工具函数

## 预算告警类型

`budget_alert_types.py` 模块提供了一个灵活的框架，用于处理不同类型的预算告警：

- `BaseBudgetAlertType`：一个抽象基类，包含所有告警类型都必须实现的抽象方法：
  - `get_event_group()`：返回告警对应的 Litellm_EntityType
  - `get_event_message()`：返回告警的消息前缀
  - `get_id(user_info)`：返回用于缓存/跟踪告警的 ID

具体实现包括：
- `ProxyBudgetAlert`：代理级预算问题的告警
- `SoftBudgetAlert`：越过软预算时的告警
- `UserBudgetAlert`：用户级预算问题的告警
- `TeamBudgetAlert`：团队级预算问题的告警
- `TokenBudgetAlert`：API 密钥预算问题的告警
- `ProjectedLimitExceededAlert`：预计支出将超出预算时的告警

使用 `get_budget_alert_type()` 工厂函数，根据给定的告警类型字符串获取相应的告警类型类：

```python
from litellm.integrations.SlackAlerting.budget_alert_types import get_budget_alert_type

# Get the appropriate handler
budget_alert_class = get_budget_alert_type("user_budget")

# Use the handler methods
event_group = budget_alert_class.get_event_group()  # Returns Litellm_EntityType.USER
event_message = budget_alert_class.get_event_message()  # Returns "User Budget: "
cache_id = budget_alert_class.get_id(user_info)  # Returns user_id
```

要添加新的预算告警类型，只需创建一个继承 `BaseBudgetAlertType` 的新类并实现所有必需方法，然后将其添加到 `get_budget_alert_type()` 函数中的字典里。

## 延伸阅读

- [在 LiteLLM 代理（网关）上设置告警的文档](https://docs.litellm.ai/docs/proxy/alerting)
