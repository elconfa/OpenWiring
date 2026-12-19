# 术语表：OpenWiring 简体中文界面

这份表是 src/i18n/ui.zh.json 的用词依据。新增或修改中文文案时请对照它，保证同一个意大利语词在界面里译法一致。
表格分两段：第 1–4 节是通用译法，第 5 节是已经定稿、不再改动的术语；第 6 节是排版规则。

---

# OpenWiring 中文（简体）术语表 v1

用于电气 CAD（电气原理图 / 端子排 / 电缆 / PLC / 报表）界面翻译。**所有条目必须严格使用本表译法**，
保证跨分块一致。括号内为参考（意大利语原文）。

## 1. 图纸与文档

| 意大利语 | 中文 | 备注 |
|---|---|---|
| schema (elettrico) | 原理图 | 上下文为「图纸页」时用「图纸」 |
| schema unifilare | 单线图 | |
| schema di rete | 网络图 | |
| schema di potenza | 一次系统图 / 动力图 | 电源部分用「动力图」 |
| pagina (di schema) | 图纸页 | 界面里「图纸」=一张图纸页 |
| copertina | 封面 | |
| cartiglio | 图框 | title block = 图框；标题栏 = 标题栏 |
| indice | 目录 | |
| distinta materiali | 材料清单 | |
| lista | 清单 | 表格类界面词 |
| lista dispositivi | 设备清单 | |
| lista morsetti | 端子清单 | |
| lista connessioni | 连接清单 | |
| lista fili (cablaggio) | 导线清单（接线） | |
| lista cavi | 电缆清单 | |
| lista connettori | 连接器清单 | |
| lista I/O PLC | PLC I/O 清单 | |
| panoramica PLC | PLC 总览 | |
| schema morsettiera | 端子排图 | |
| layout quadro | 柜体布置图 | |
| piano indirizzi IP | IP 地址规划 | |
| nodi di rete | 网络节点 | |
| collegamenti di rete | 网络连接 | |
|备注 / commento | 备注 | |
| revisione | 版本 | 修订记录 = 修订记录 |

## 2. 元件与电气术语

| 意大利语 | 中文 |
|---|---|
| filo / fili | 导线 |
| conduttore / conduttori | 导体 | 电缆内的芯线也统一译“导体”（GB/T 3956 用词） |
| sezione (del filo) | 截面积（mm²） |
| morsetto / morsetti | 端子 |
| morsettiera / morsettiere | 端子排 |
| ponticello | 短接片 / 跳线 |
| contatto / contatti | 触点 |
| bobina | 线圈 |
| dispositivo / dispositivi | 设备 |
| elemento | 元件 |
| simbolo / simboli | 符号 |
| funzione | 功能 |
| articolo / articoli | 物料（parts） |
| codice articolo | 物料号 |
| costruttore | 制造商 |
| connettore | 连接器 |
| pin / pin usati | 引脚 / 已用引脚 |
| cavo / cavi | 电缆 |
| segnale | 信号 |
| tensione | 电压 |
| corrente | 电流 |
| potenza | 功率 |
| potenziale | 电位 |
| fase / neutro / terra | 相线 L / 中性线 N / 保护地 PE |
| alimentazione | 供电 |
| alimentatore | 电源 |
| trasformatore | 变压器 |
| relè | 继电器 |
| relè termico | 热过载继电器 |
| relè di sicurezza | 安全继电器 |
| temporizzatore | 定时器 |
| contattore | 接触器 |
| teleruttore | 开关装置（具体看上下文：线圈/触点组合用「开关」） |
| sezionatore | 隔离开关 |
| fusibile | 熔断器 |
| portafusibile | 熔断器座 |
| interruttore | 开关 |
| interruttore generale | 总开关 |
| interruttore magnetotermico | 微型断路器 |
| interruttore differenziale / differenziale | 漏电保护器 |
| salvamotore | 电机保护开关 |
| avviatore | 启动器 |
| avviatore statico | 软启动器 |
| inverter / convertitore di frequenza | 变频器 |
| pulsante | 按钮 |
| selettore | 选择开关 |
| lampada | 指示灯（普通灯具用「灯具」） |
| spia / lampada di segnalazione | 指示灯 |
| segnalatore acustico | 蜂鸣器 |
| sirena | 警笛 |
| finecorsa | 限位开关 |
| sensore | 传感器 |
| sensore induttivo / capacitivo | 电感式 / 电容式传感器 |
| fotocellula | 光电传感器 |
| encoder | 编码器 |
| pressostato | 压力开关 |
| termostato | 温控器 |
| flussostato | 流量开关 |
| galleggiante | 浮球开关 |
| valvola | 阀 |
| elettrovalvola | 电磁阀 |
| ventilatore | 风扇 |
| compressore | 压缩机 |
| motore | 电机 |
| pompa | 泵 |
| nastro trasportatore | 输送带 |
| resistenza | 电阻 |
| riscaldatore | 加热器 |
| quadro (elettrico) | 柜（配电柜 / 电控柜） |
| quadro master | 主柜 |
| pulsantiera | 操作台 |
| cassetta di derivazione | 接线箱 |
| pannello operatore | 操作面板 |
| illuminazione | 照明 |
| condizionatore | 空调 |

## 3. 网络与 PLC

| 意大利语 | 中文 |
|---|---|
| PLC | PLC（保留英文缩写） |
| CPU | CPU |
| canale | 通道 |
| scheda PLC | PLC 模块 |
| stazione PLC | PLC 站点 |
| I/O | I/O |
| punto I/O | I/O 点 |
| indirizzo | 地址 |
| indirizzo IP | IP 地址 |
| maschera (di rete) | 子网掩码 |
| nodo | 节点 |
| porta | 端口 |
| segmento / BUS | 网段 / 总线 |
| rete | 网络 |
| circuito di comando | 控制回路 |
| circuito di potenza | 动力回路 |
| circuiti ausiliari | 辅助回路 |

## 4. 界面通用动词与名词

| 意大利语 | 中文 |
|---|---|
| Apri / Apri… | 打开 / 打开… |
| Salva | 保存 |
| Salva come… | 另存为… |
| Chiudi | 关闭 |
| Annulla | 取消 |
| Annulla (##modifica) | 撤销 |
| Applica | 应用 |
| Elimina | 删除 |
| Copia | 复制 |
| Incolla | 粘贴 |
| Taglia | 剪切 |
| Duplica | 复制副本 |
| Cerca | 查找 |
| Cerca e sostituisci | 查找和替换 |
| Sostituisci | 替换 |
| Stampa | 打印 |
| Esporta | 导出 |
| Importa | 导入 |
| Nuovo / Nuova | 新建 |
| Progetto | 项目 |
| Pagina / pagine | 图纸页 | 项目里的一页图；清单页 / 目录页按页型另译 |
| Scheda | 页签 |
| Elenco | 列表 |
| Proprietà | 属性 |
| Impostazioni | 设置 |
| Menu | 菜单 |
| Barra degli strumenti | 工具栏 |
| Barra multifunzione | 多功能区 |
| Vista | 视图 |
| Inserisci | 插入 |
| Modifica | 编辑 |
| Strumenti | 工具 |
| Aiuto | 帮助 |
| Inserimento | 输入 |
| Seleziona | 选择 |
| Deseleziona | 取消选择 |
| Seleziona tutto | 全选 |
| Inverti selezione | 反选 |
| Conferma | 确认 |
| Annulla operazione | 取消操作 |
| Caricamento… | 加载中… |
| Salvataggio… | 保存中… |
| Errore | 错误 |
| Avviso | 警告 |
| Attenzione | 注意 |
| Sì / No | 是 / 否 |
| Ok | 确定 |
| Nessuno / Nessuna | 无 |
| Tutti / Tutte | 全部 |
| Solo | 仅 |
| Facoltativo | 可选 |
| Obbligatorio | 必填 |
| Predefinito / Predefinita | 默认 |
| Personalizzato | 自定义 |
| Avanzamento | 进度 |
| Larghezza / Altezza | 宽度 / 高度 |
| X / Y | X / Y |
| Dimensione | 尺寸 |
| Valore | 值 |
| Tipo | 类型 |
| Nome | 名称 |
| Descrizione | 描述 |
| Codice | 编码 |
| Quantità | 数量 |
| Numero | 编号 |
| Numero di filo / numeri filo | 导线号 |
| Posizione | 位置 |
| Luogo | 位置（场地/地点） |
| Colore | 颜色 |
| Sezione | 截面积 |
| Livello / piano | 层 |
| Filiera | 筛选 |
| Ordina per | 排序方式 |
| Totale | 合计 |
| Verifica | 检查 |
| Controlli | 检查项 |
| Errori | 错误 |
| Avvisi | 警告 |
| Non trovato | 未找到 |
| Nessun risultato | 无结果 |
| Non è stato possibile | 无法 |
| Ricarica | 重新加载 |
| Predefinito | 默认 |

## 5. 已定稿的术语

| 意大利语 | 中文 | 说明 |
|---|---|---|
| sigla / designazione | 代号 | 设备与端子的标识；不用“标记”“位号”“标号” |
| profilo (profilo di impostazioni) | 配置方案 | 不用“配置文件”“配置” |
| ripartitore | 分配端子 | 母线/端子分配器 |
| conduttore | 导体 | 电缆内芯线也用“导体” |
| pagina (di schema) | 图纸页 | 页面类型：图纸页 / 清单页 / 目录页 |
| contatti di potenza / di potenza | 主触点 | |
| controparte | 配对件 | |
| commessa | 合同号 | 图框字段 |
| barra multifunzione | 多功能区 | Ribbon |
| inchiostro | 墨色 | |
| maschera (piano indirizzi IP) | 子网掩码 | 不是“遮罩” |
| schema (disegno) | 原理图 | |
| schema unifilare / di rete / morsettiera | 单线图 / 网络图 / 端子排图 | |
| Visualizza (menu) | 视图 | |
| Controlli | 检查项 | |
| riquadro | 方框（图元）/ 面板（可停靠窗口） | 按语境区分 |
| rimando | 交叉引用 | |
| segnalazione | 提示 | |
| NA / NC | 常开 / 常闭 | 接触类型，展开写 |
| C##corsivo / G##grassetto / S##sottolineato | I / B / U | 富文本按钮上的字母，与英文版一致 |
| Fisso / Pettine (ponte) | 固定 / 梳形 | 短接片类型 |
| Canale (PLC) | 通道 | |
| Canale (colore) | 颜色 | 如 “Canale A (pin 4) della prima presa” = 通道 A |
| Modello (libreria) / Modello##albero / Modello##IA | 模板 / 模型 / 模型 | |

## 6. 排版规则

- 意大利语用 `«…»` 引号，中文用 `“…”`（全角弯引号）。
- 意大利语长句用逗号/句号，中文用 `，` `。` `：` `；` `？` `！`（全角）。
- 菜单项与按钮里的 `…`（省略号）保留。
- 分隔符 ` · `、` / `、` - ` 保留原样（前后空格照旧）。
- 结尾的 `:` 改为中文全角 `：`；结尾的 `?` 改为 `？`；结尾的 `!` 改为 `！`。
- 括号 `( )` 在中文里用全角 `（ ）`，但 `(F)`、`(×2)`、`(F5)` 这类快捷键/规格标记保留半角并保留内部内容。
- 单位、型号、代码、文件扩展名、产品名保持原样：`24 V`、`mm²`、`CSV`、`EDZ`、`TIA Portal`、`CODESYS`、`TwinCAT`、`EPLAN`、`OpenWiring`、`Modbus`、`Profinet`、`EtherCAT`。
- 占位符 `{0}`、`{1}` 必须原样保留，数量与顺序不变；参数前后按中文习惯加空格，例如 `{0} 个问题`。
- 行首/行尾的空白与 `·` 等装饰符号照抄。
