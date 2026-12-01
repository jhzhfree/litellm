# .circleci

`main` 上的 `integration` 工作流由 CircleCI 项目设置中的计划流水线运行，在 `main` 上以 cron `9 0-8,14-23 * * *`（UTC）执行，且不带流水线参数。此文件中没有 `triggers:` 块，因为带有该块的工作流只会按其计划运行，那样设置 `run_migration_tests` 或 `routing_parity_base` 的 API 流水线就不会再运行它。如果 main 不再获得集成运行，请检查该计划是否仍然存在，并用这些值重新创建它

作业使用 `checkout_over_https` 命令克隆，绝不使用内置的 `checkout` 步骤，因为 CircleCI 会回退到项目的 SSH checkout 密钥（该密钥没有 GitHub App 访问权限），GitHub 会拒绝该密钥，而公开仓库不需要密钥。它会以完整历史但不包含文件内容的方式抓取作业的提交（`--filter=blob:none`），与内置步骤一样，这样 `scripts/path_filter.sh` 就能找到 merge base

从另一个 commit 检出文件的步骤会使用 `--no-filter` 抓取该 commit，就像 `routing_parity` 所做的那样，因为克隆中没有文件内容，否则 git 会为每个缺失文件单独发起一次请求下载，对于 routing parity base 来说这需要 210 到 896 秒
