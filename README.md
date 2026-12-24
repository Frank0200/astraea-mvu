# ASTRAEA MVU

部署时从本仓库取用固定版本文件，放到自有站点。请勿将账号令牌写进角色卡。MVU 上游许可证和依赖声明适用于各自列出的文件。

[astraea-schema.mjs](astraea-schema.mjs) 是独立编写的变量注册与校验模块。用法和接口限制见 [SCHEMA.md](SCHEMA.md)。不包含第三方的非商业注册脚本。测试命令为 `node --test astraea-schema.test.mjs`。

## MagVarUpdate 主脚本

本目录保存 [MagicalAstrogy/MagVarUpdate 固定提交](https://github.com/MagicalAstrogy/MagVarUpdate/tree/571f5d6439fc66415effb6fc45547cec88ab4062) 的脚本与授权资料。以下三个文件保持上游原始字节。

- [bundle.js](bundle.js) 为 MVU 主脚本。
- [bundle.js.LICENSE.txt](bundle.js.LICENSE.txt) 保留 Pinia 原始声明。
- [LICENSE](LICENSE) 为 MVU 的 MIT 许可证，保留 MagicalAstrogy 与 StageDog 的署名及许可文本。

[THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) 收录上游组件列表中 24 个项目的许可文本及来源，包括 Pinia 3.0.3。上游列表也包含开发工具和远程包。

## 运行条件

宿主需要提供兼容的酒馆脚本环境和全局对象，包括 Zod 的 z。此目录未附带酒馆助手、其他项目或 npm 包。

[静态导入清单](npm-imports.txt) 列出主脚本直接引用的 51 个 jsDelivr npm 地址。@earendil-works/pi-ai 1.3.0 有 43 个入口，@google/genai 2.21.0 有 1 个入口。另有 @intlify/core-base、@intlify/shared、jsonrepair、compare-versions、json5、klona、mathjs 各 1 个入口，其地址未锁定版本。清单仅覆盖直接静态导入，不覆盖各包的间接依赖或可选模型服务。

服务器安装同名 npm 包不会自动替换浏览器里的这些网址。需要离线运行时，请在部署阶段本地打包或显式重写依赖路径，并进行断网验证。固定 MVU 提交只能锁定主脚本。此次仅做文件校验，未执行脚本。

## 文件核对

[SHA256SUMS](SHA256SUMS) 记录本目录其余文件的 SHA-256 值。验证时请使用原文件字节，避免自动转换换行符。
