# litellm_team_block 资源

管理现有 AI-SecurityGw 团队的阻塞状态。创建此资源会阻塞该团队（其密钥发起的所有调用都会被拒绝）；销毁此资源则会解阻塞该团队。

如果团队在 Terraform 之外被解阻塞（或被删除），该资源会从状态中移除，Terraform 会在下次 apply 时计划重新阻塞它。

## 用法示例

```hcl
resource "litellm_team" "example" {
  team_alias = "suspended-team"
}

resource "litellm_team_block" "example" {
  team_id = litellm_team.example.id
}
```

## 参数参考

支持以下参数：

* `team_id` -（必填，强制新建资源）要阻塞的团队 ID。

## 属性参考

除上述参数外，还会导出以下属性：

* `id` - 团队 ID。
* `blocked` - 团队当前是否被阻塞。只要此资源存在，就始终为 `true`。

## 导入

团队阻塞状态可以使用团队 ID 导入：

```shell
terraform import litellm_team_block.example team-1234
```
