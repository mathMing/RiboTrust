# 网站内置组件来源

| 文件 | 来源和署名 | 本地适配 | 许可 |
| --- | --- | --- | --- |
| `components/ui/button.tsx` 和 `components/ui/dialog.tsx` | shadcn/ui 的 [Button](https://ui.shadcn.com/r/styles/new-york-v4/button.json) 和 [Dialog](https://ui.shadcn.com/r/styles/new-york-v4/dialog.json) | 使用项目导入别名、减少动效设置、中文关闭文案及小屏弹窗滚动 | [MIT · shadcn](shadcn-ui.md) · [上游许可](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md) |
| `components/ui/dot-pattern.tsx` | [Dillion Verma](https://github.com/dillionverma) 在 [21st.dev 发布的 Dot Pattern](https://21st.dev/@dillionverma/components/dot-pattern)，来源为 [Magic UI](https://magicui.design/docs/components/dot-pattern) 的 [组件注册表](https://magicui.design/r/dot-pattern.json) | 保留 SVG 点阵的间距、偏移、半径及可选发光效果。改用单个平铺图案，避免大量独立动画干扰 3D 视图。 | [MIT · Magic UI](magic-ui.md) · [上游许可](https://github.com/magicuidesign/magicui/blob/main/LICENSE.md) |

这些组件以本地源码使用，运行时无须访问注册表。分发项目时请一并保留许可文件。
