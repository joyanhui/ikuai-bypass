# 更新记录

## 2027-01-02 构建方式统一

- 新增构建脚本 `script/build.sh`，以后编译统一用脚本：`./script/build.sh [target]`，默认目标 `x86_64-unknown-linux-musl`，产物 `target/<target>/release/ikb-cli`。
- 脚本用 zig 做交叉编译，脚本自己生成 zig cc、zig c++、zig ar 包装并设置链接器，不再手工拼交叉编译命令。
- 脚本先构建前端 dist 再编 CLI，跳过前端用 `SKIP_FRONTEND=1`。
- Rust 一律用日更版 nightly，锁定 `nightly-2027-01-01`，不用稳定版，不跟进新版；脚本会校验工具链。
- `flake.nix` 的 devShell 带上 zig，`nix develop` 进入即可用。
- 编译并行默认 4 核，带 `-Z embed-metadata=no` 减小 target 占用。
