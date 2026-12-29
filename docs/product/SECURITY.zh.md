# 数据隐私与安全

## 安全公告

AI-SecurityGw 维护一个面向所有人的安全公告邮件列表。对于我们发布特别严重漏洞的修复程序，或任何可被未经认证攻击者利用的漏洞的修复程序，订阅者通常会提前一到两天收到通知。此通知以最大努力方式提供

要订阅，请访问 [https://berriai.github.io/security-announce-signup/](https://berriai.github.io/security-announce-signup/)

## 安全漏洞报告指南

> [!WARNING]
> 未包含演示该漏洞利用的视频的报告将在不审核的情况下关闭。请参阅下方 [Reproduction Video Requirement](#reproduction-video-requirement)。

我们重视安全社区在保护我们的系统和用户方面所发挥的作用。要报告安全漏洞：

- 在 GitHub 上提交私密漏洞报告：[Report a vulnerability](https://github.com/BerriAI/litellm/security/advisories/new)
- 包含复现问题的步骤
- 包含一段视频或屏幕录制，演示针对一个运行中的 AI-SecurityGw 实例的完整利用过程，从初始访问到产生影响。仅限 CLI 的利用可以使用终端录制（例如 asciinema）。
- 提供任何相关的其他信息

### 复现视频要求

每份报告都必须包含一段演示该漏洞利用的视频。AI 工具让生成听起来合理但实际无法复现的漏洞报告变得容易，而筛选这些报告会占用处理真实问题的时间。未提交有效复现视频的报告将在不审核的情况下关闭。如果你向已关闭的报告添加视频，我们会重新打开并筛选它。

### 漏洞类别

我们将漏洞分为以下几类：

**P0：供应链攻击**

攻破我们 CI/CD 流水线的攻击，使恶意行为者能够将我们的 PyPI 包或 Docker 镜像（GHCR 或 Docker Hub）指向有漏洞或被篡改的制品。

**P1：未经认证的代理访问**

应用级攻击，未经认证的用户能够访问 AI-SecurityGw 代理实例上本应受保护的数据（例如 API 密钥）。

**P2：已认证用户的恶意操作**

应用级攻击，已认证用户能够执行超出其预期权限的操作，例如权限提升或未经授权的数据访问。

### 漏洞赏金计划

我们会根据严重程度为负责任披露的漏洞提供赏金：

**请注意，目前只有 P0/P1 报告有资格获得赏金，但仍鼓励提交 P2 漏洞**

| 严重程度 | 赏金范围        | 示例                     |
| -------- | --------------- | ------------------------ |
| **严重** | $1,500 - $3,000 | P0 供应链攻破            |
| **高**   | $500 - $1,500   | P1 未经认证的代理访问    |
| **中**   | N/A             | P2 已认证权限提升        |
| **低**   | N/A             | 轻微信息泄露、低影响错误配置 |

要获得赏金资格，报告必须包含清晰的复现步骤、上文所述的复现视频，且不得涉及你不拥有的系统或账户。我们会及时审核所有提交，并在 5 个工作日内跟进。

### 已知非问题

- 需要设置时配置错误才能发起的攻击（例如未在代理配置中设置 `master_key`）**明确不在范围内**，不被视为漏洞。

## 安全措施

### AI-SecurityGw Github

- 所有提交都会经过 Github 的 CodeQL 检查

### 自托管 AI-SecurityGw 实例

- **当你自托管时，AI-SecurityGw 服务器不会存储任何数据或遥测信息**
- 有关安装和配置，请参见：[Self-hosting guided](https://docs.litellm.ai/docs/proxy/deploy)
- **遥测** 当你自托管 AI-SecurityGw 时，我们不运行任何遥测

### AI-SecurityGw Cloud

- 我们使用你的 `AI_SECURITYGW_MASTER_KEY` 加密存储的所有数据，并使用 TLS 加密传输中的数据。
- 我们的数据库和应用程序运行在 GCP、AWS 基础设施上，部分由 NeonDB 管理。
    - 美国数据区域：北加州（AWS/GCP `us-west-1`）和弗吉尼亚（AWS `us-east-1`）
    - 欧盟数据区域德国/法兰克福（AWS/GCP `eu-central-1`）
- 所有用户都可以通过 OAuth 2.0 使用 Google、Okta、Microsoft、KeyCloak 的 SSO（单点登录）。
- 带保留策略的审计日志
- 控制可访问你的 Cloud AI-SecurityGw 实例的允许 IP 地址

如有安全咨询，请联系 security@berri.ai

#### AI-SecurityGw Cloud 支持的数据区域

AI-SecurityGw 支持以下数据区域：

- 美国，北加州（AWS/GCP `us-west-1`）
- 欧洲，德国法兰克福（AWS/GCP `eu-central-1`）

这些区域之间的所有数据、用户账户和基础设施完全隔离
