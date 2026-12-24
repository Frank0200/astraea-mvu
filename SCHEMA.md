# ASTRAEA 角色状态校验

将 `astraea-schema.mjs` 放到自己的模块目录。该文件不联网、不引入其他包，只在收到 MVU 事件时替换当前对象的 `stat_data`（角色状态）。它不读历史楼层、不写存档、不注册编辑器，也不生成 MVU 自己的结构描述。

## 在角色脚本中调用

宿主提供 Zod 4 的 `z`、`Mvu` 和 `eventOn`。在脚本模块中等 MVU 就绪后注册一次。若宿主自行管理初始化，可在就绪回调内直接注册。

```js
import { registerMvuSchema } from './astraea-schema.mjs';

await waitGlobalInitialized('Mvu');
const stop = registerMvuSchema(z => z.looseObject({
  体力: z.coerce.number().int().min(0).max(100).default(100),
}));
globalThis.addEventListener('pagehide', stop, { once: true });
```

已有同步规则时可直接传入 `registerMvuSchema(Schema)`。工厂只在注册时调用一次，可通过第二个参数传入完整模拟宿主。卸载或换卡前调用返回的 `stop()`，再调用也安全。订阅需要返回带 `stop()` 的对象，或由宿主提供 `eventRemoveListener`。示例用宽松对象以保留未列出的业务字段。写回内容取自规则的解析结果，使用默认的 Zod 对象规则时要注意未声明字段可能被过滤。

## 故障处理

- 初始化只在缺少状态时用空对象尝试规则默认值。初始化数据不合法时保留现场并发出无内容详情的警告。
- 更新失败会重新校验同一事件所带的旧状态。若旧状态也不合格或缺失，保留当前输入并警告。不会跨聊天或跨回复缓存。宿主仍有可能保存无效输入，需另行处理这种情况。
- 规则应为同步、可重复执行的纯函数，输入输出是普通 JSON 对象。拒绝循环、非有限数和危险键名。根层 `$meta` 与 `$internal` 由宿主管理，绕过规则并保留当前引用。展示数据与变更摘要不重算。
- 仅处理注册后收到的事件。异步校验、其他插件后续改写、既有存档迁移均超出范围。

## 零依赖示例与测试

在模块目录执行 `node --test astraea-schema.test.mjs`。该文件包含可直接运行的模拟宿主与手写 `safeParse` 接口示例，不需要安装 Zod 或启动酒馆。开发验证使用 Node.js 22。真实 Zod 版本、脚本加载时机、事件先后顺序和楼层持久化效果仍须在目标宿主测试。

事件依据为 [MVU 的事件类型声明](https://github.com/MagicalAstrogy/MagVarUpdate/blob/b42817925d0391c15fa242a8238d2bbe28eb6319/src/variable_def.ts)。初始化的第二个参数为回复序号，只有更新结束事件传入旧状态。取消监听采用 [酒馆助手的事件声明](https://github.com/N0VI028/JS-Slash-Runner/blob/9ae1ea4f1f9800ed559fe16b03b9d5045d9d4070/@types/iframe/event.d.ts)。
