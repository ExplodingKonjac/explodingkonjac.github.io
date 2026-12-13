---
title: ♿ 北航计组实验轮椅教程 ♿
description: 【未完待续】面向北航计算机组成原理实验的轮椅教程，以抽象封装与 DRY 为核心思想，从 P3 单周期到 P7 流水线与异常处理，手把手带你拿下计组实验理论值。
pubDate: 2026-12-08
tags: [co, computer-organization, logisim, verilog]
draft: false
---

## 前言

大二之秋，予始修计组于北航。越数月，时序通和，百指具兴，乃重构流水，革其旧制，寓编号记分之法于其间，因撰轮椅教程以记之。

予观夫计组胜状，在实验上机。拉电线，加指令，流水汤汤，横无际涯；阻塞转发，时序万千。此则计组实验之大观也，前人之述备矣。然则北通 jal，南极 eret，迁客骚人，多挂于此，览物之情，得无异乎？

若夫旧法造核，模块纷繁，飞线如麻，信号排空；真值隐曜，冒险潜形；加指不行，线倾路摧；机房冥冥，报错哀啼。用斯法也，则有退课弃选，忧挂畏重，满目红叉，感极而悲者矣。

至若轮椅既成，脉络澄明，四级合一，端口清宁；编号传流，译码归宗；计数自减，宏义青青。而或新指临门，数行即定，前递自通，异常澄净，绿灯互答，此乐何极！用斯法也，则有心旷神怡，挂科偕忘，准时下班，其喜洋洋者矣。

嗟夫！予尝求古仁人之心，或异二者之为。何哉？不以 AC 喜，不以 WA 悲；居顶层之高则忧其繁，处细节之微则忧其漏。是写亦忧，调亦忧。然则何时而乐耶？其必曰：“先众人之坑而填，后众人之过而乐”乎！噫！微斯人，吾谁与归？

## 基本思想

我对于计组实验的思想基本上可以归类为下面三点：抽象与封装、Don't Repeat Yourself、相信优化器。

### 抽象与封装

这个其实就是面向对象先导讲过的内容。设计 CPU 其实和面向对象关联很大。当你要设计一个模块的时候，你需要给这个模块的功能以一个简介的定义，也就是“抽象”；模块的内部实现和模块外部的代码独立，外部代码无需关心内部实现，内部实现修改也不需要影响外部代码，这就是“封装”；设计合理的输入输出端口，并规范其含义，这就是所谓的“接口”。

良好的封装应该是高内聚低耦合的，这在 CPU 中也同样适用。如果你封装出来的模块之间需要大量的信号相互交互，尤其是这些信号还和模块的具体实现有关，这个封装就是坏的。一个良好的封装可以让模块之间尽量解耦，相互根据最简单的“通用协议”进行交互。

### Don't Repeat Yourself

代码难以维护的一个很常见的原因就是 repetition。对于重复的代码逻辑，我们尽量需要将其抽离出一个变量、一个函数或者一个宏。通常而言：

- 如果这是一个不变的表达式，我们通常将其抽离成变量；
- 如果这是一个带有参数的表达式，我们通常将其抽离成宏；
- 如果这是一个带有参数的较为复杂的计算过程，我们通常将其抽离成函数。

这其实和写正常的程序没有什么区别——写 C 的那套设计思想放到 Verilog 里面大部分仍然是适用的。

### 相信优化器

有时候人类写代码总会有一种感觉，“我要这么写，因为这么写性能会更好”。

但实际上，这种感觉在现代编译器下是完全不必要的。大部分程序员能够想到的 trivial 优化，编译器一样能做到。Verilog 也类似。ISE 的综合器优化已经十分成熟，能够识别出各种代码模式，你手动的优化其实大多数时候甚至不如综合器自己优化的效果好。就算是功利地来讲，BUAA CO 实验只需要仿真，不需要上板，那么那些实际上板子才需要考虑的问题这里都可以抛掉。

所以，如果一个功能有两种写法，一种复杂但是看起来更优，一种看起来更劣但是简单，这种时候你应该无脑选择后者。

## P0～P2

基本功不讲。

## P3

好的，我们直接进入第一关：单周期 CPU。

首先，我们需要将 CPU 按照功能模块进行划分：

- 取指令模块（IFU）：包含一个 ROM 储存指令的机器码，内部维护了 PC 寄存器，可以输出 PC 的值以及当前的指令机器码；
- 数据储存器（DM）：包含一个 RAM，可以输入地址、写使能、写数据，输出读取的数据；
- 解码模块（DEC）：将指令的机器码进行拆分，拆出有含义的具体字段；
- 寄存器堆（GRF）：管理寄存器，可以输入读地址、写使能、写地址、写数据，输出读取的数据；
- 算术运算单元（ALU）：统一进行算术运算，输入运算类型、运算数，输出运算结果；
- 控制器（CTRL）：解读指令，输出一系列控制信号。

接下来一个个看一下每个模块的输入输出端口怎么设计。为了方便起见我们忽略 `clk`, `reset` 这些通用的端口。

### IFU

IFU 需要维护 $\mathrm{PC}$ 计数器并进行取指，还要支持跳转操作。除了跳转之外我们并没有其它需要改变 IFU 内部状态的操作，因此输入端口只有两个：

- `pc_we`：$\mathrm{PC}$ 的写入使能信号；
- `pc_wd[31:0]`：$\mathrm{PC}$ 的写入数据，当 `pc_we` 为高电平时，覆盖 $\mathrm{PC}$ 的值，否则 $\mathrm{PC} 自增 $4$。

输出端口也只有两个：

- `pc_data[31:0]`：$\mathrm{PC}$ 寄存器当前的值；
- `instr[31:0]`：取出的指令机器码。

可以参考下面的实现。因为默认情况下 Logisim 的寄存器元件初态都是值为 $0$，我们需要将其手动平移 $\mathrm{0x3000}$。

:::figure[IFU 模块实现]{#p3-ifu-implementation}

```tikz IFU 模块数据通路实现图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  const/.style={font=\footnotesize\ttfamily, anchor=east},
  lbl/.style={font=\small\sffamily}
]

% Left input ports
\node[port, anchor=east] (in_we) at (0, 3.4) {pc\_we};
\node[port, anchor=east] (in_wd) at (0, 0.5) {pc\_wd[31:0]};

% Constant 4 (for PC + 4)
\node[const] (c4) at (1.35, 1.8) {0x4};
\draw[wire] (c4.east) -- (2.0, 1.8);

% Constant 0x3000 (for pc_wd - 0x3000)
\node[const] (c3000_sub) at (1.35, 0.1) {0x3000};
\draw[wire] (c3000_sub.east) -- (2.0, 0.1);

% Top-left Adder (+)
\draw[block] (2.0, 1.55) rectangle (2.9, 2.45);
\node[lbl] at (2.45, 2.0) {\large $+$};

% Bottom-left Subtractor (-)
\draw[block] (2.0, -0.15) rectangle (2.9, 0.75);
\node[lbl] at (2.45, 0.3) {\large $-$};

% Wire from pc_wd to Subtractor
\draw[bus] (in_wd.east) -- (2.0, 0.5);

% 2-to-1 MUX (trapezoid)
\draw[block] (3.8, 0.0) -- (3.8, 2.3) -- (4.55, 1.85) -- (4.55, 0.45) -- cycle;
\node[font=\scriptsize\sffamily] at (3.98, 2.0) {0};
\node[font=\scriptsize\sffamily] at (3.98, 0.3) {1};
\node[font=\scriptsize\sffamily] at (4.22, 1.15) {MUX};

% Wires into MUX
\draw[bus] (2.9, 2.0) -- (3.8, 2.0);
\draw[bus] (2.9, 0.3) -- (3.8, 0.3);

% Wire from MUX to PC
\draw[bus] (4.55, 1.15) -- (5.45, 1.15);

% PC Register
\draw[block] (5.45, 0.45) rectangle (6.35, 1.85);
\node[lbl] at (5.9, 1.22) {\textbf{PC}};
% Clock triangle
\draw[line width=0.6pt] (5.78, 0.45) -- (5.9, 0.63) -- (6.02, 0.45);

% PC output trunk & junction
\coordinate (pc_out) at (7.1, 1.15);
\draw[line width=0.9pt] (6.35, 1.15) -- (pc_out);
\fill (pc_out) circle (1.6pt);

% Feedback wire to PC + 4 and PC + 0x3000
\coordinate (pc_top) at (7.1, 2.85);
\draw[line width=0.9pt] (pc_out) -- (pc_top);
\fill (pc_top) circle (1.6pt);

% Feedback left to PC + 4
\draw[bus] (pc_top) -- (1.45, 2.85) -- (1.45, 2.2) -- (2.0, 2.2);

% Wire from pc_we to MUX select (with white halo over crossing)
\draw[line width=2.6pt, white] (4.175, 3.05) -- (4.175, 2.65);
\draw[wire] (in_we.east) -- (4.175, 3.4) -- (4.175, 2.075);

% Top-right Adder (+ 0x3000)
\draw[block] (8.85, 2.2) rectangle (9.75, 3.1);
\node[lbl] at (9.3, 2.65) {\large $+$};
\draw[bus] (pc_top) -- (8.85, 2.85);
\node[const] (c3000_add) at (8.45, 2.45) {0x3000};
\draw[wire] (c3000_add.east) -- (8.85, 2.45);

% Output pc_data[31:0]
\node[port, anchor=west] (out_pc) at (11.1, 2.65) {pc\_data[31:0]};
\draw[bus] (9.75, 2.65) -- (out_pc.west);

% Branch down to ROM
\draw[bus] (pc_out) -- (7.1, -0.35) -- (8.85, -0.35);
% Bit-slice [13:2]
\draw[line width=0.7pt] (7.85, -0.48) -- (8.05, -0.22);
\node[font=\scriptsize\ttfamily] at (7.95, -0.02) {[13:2]};

% ROM (Instruction Memory)
\draw[block] (8.85, -1.0) rectangle (10.35, 0.3);
\node[lbl] at (9.6, -0.35) {\textbf{ROM}};
\node[font=\scriptsize\ttfamily] at (9.01, -0.35) {A};
\node[font=\scriptsize\ttfamily] at (10.19, -0.35) {D};

% Output instr[31:0]
\node[port, anchor=west] (out_instr) at (11.1, -0.35) {instr[31:0]};
\draw[bus] (10.35, -0.35) -- (out_instr.west);

\end{tikzpicture}
```

:::

### DM

DM 的实现就更容易了，基本上只是给 Logisim 自带的 RAM 封装了一层。我们需要的输入端口有：

- `mem_addr[31:0]`：访问 DM 的地址；
- `mem_we`：写入使能信号；
- `mem_wd[31:0]`：写入数据。

DM 的输出端口只有 `mem_data[31:0]` 表示读取出的字节。

由于实际 DM 的大小没有 $2^{32}$，并且要求读取地址是字地址，在 DM 的内部还需要用分线器稍微截取一下 `mem_addr`。其他部分基本上就是连接到 RAM 对应的接口即可。

参考实现：

:::figure[DM 模块实现]{#p3-dm-implementation}

```tikz DM 模块数据通路实现图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  lbl/.style={font=\small\sffamily}
]

% Left input ports
\node[port, anchor=east] (in_we) at (0, 2.2) {mem\_we};
\node[port, anchor=east] (in_addr) at (0, 1.2) {mem\_addr[31:0]};
\node[port, anchor=east] (in_wd) at (0, 0.4) {mem\_wd[31:0]};

% RAM block
\draw[block] (2.8, -0.1) rectangle (5.2, 1.65);
\node[lbl] at (4.0, 0.82) {\textbf{RAM}};

% Port labels inside RAM
\node[font=\scriptsize\ttfamily] at (4.0, 1.48) {WE};
\node[font=\scriptsize\ttfamily] at (2.98, 1.2) {A};
\node[font=\scriptsize\ttfamily] at (3.12, 0.4) {Din};
\node[font=\scriptsize\ttfamily] at (4.86, 0.8) {Dout};

% Clock triangle at bottom
\draw[line width=0.6pt] (3.88, -0.1) -- (4.0, 0.08) -- (4.12, -0.1);

% Wires from inputs to RAM
\draw[wire] (in_we.east) -- (4.0, 2.2) -- (4.0, 1.65);
\draw[bus] (in_addr.east) -- (2.8, 1.2);
\draw[bus] (in_wd.east) -- (2.8, 0.4);

% Bit-slice [25:2] on mem_addr
\draw[line width=0.7pt] (1.3, 1.07) -- (1.5, 1.33);
\node[font=\scriptsize\ttfamily] at (1.4, 1.53) {[25:2]};

% Output port
\node[port, anchor=west] (out_data) at (6.2, 0.8) {mem\_data[31:0]};
\draw[bus] (5.2, 0.8) -- (out_data.west);

\end{tikzpicture}
```

:::

### DEC

DEC 只需要用 splitter 拆线就行了。输入信号只有 `instr[31:0]`，输出就是根据 MIPS 的解码规则，拆分出来 `opcode[5:0]`, `rs[4:0]`, `rt[4:0]`, `rd[4:0]`, `shamt[4:0]`, `funct[5:0]`, `imm[15:0]`，以及跳转目标 `jmm[25:0]`。

:::figure[DEC 模块实现]{#p3-dec-implementation}

```tikz DEC 模块分线示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  bus/.style={draw=black, line width=0.9pt, ->},
  port/.style={font=\small\ttfamily},
  slice/.style={font=\scriptsize\ttfamily}
]

% Input port
\node[port, anchor=east] (in_instr) at (0, 0.175) {instr[31:0]};
\draw[line width=1.1pt] (in_instr.east) -- (1.4, 0.175);

% Vertical splitter trunk
\draw[line width=1.4pt] (1.4, -2.1) -- (1.4, 2.45);

% Output taps with bit-slice notation
\foreach \y/\bits/\name in {
  2.45/{[31:26]}/opcode[5:0],
  1.80/{[25:21]}/rs[4:0],
  1.15/{[20:16]}/rt[4:0],
  0.50/{[15:11]}/rd[4:0],
  -0.15/{[10:6]}/shamt[4:0],
  -0.80/{[5:0]}/funct[5:0],
  -1.45/{[15:0]}/imm[15:0],
  -2.10/{[25:0]}/jmm[25:0]
} {
  \draw[bus] (1.4, \y) -- (3.3, \y);
  \draw[line width=0.7pt] (2.25, \y - 0.11) -- (2.45, \y + 0.11);
  \node[slice] at (2.35, \y + 0.25) {\bits};
  \node[port, anchor=west] at (3.4, \y) {\name};
}

\end{tikzpicture}
```

:::

如果你乐意的话，也可以把 DEC 输出加上 `imm` 的零扩展和符号扩展。

### GRF

GRF 就很简单了，课下都要求造过的。输入信号是：

- `rs[4:0]`：第一个读地址；
- `rt[4:0]`：第二个读地址；
- `reg_we`：写入使能信号；
- `reg_addr[4:0]`：写入地址；
- `reg_wd[31:0]`：写入数据。

输出信号是：

- `rs_data[31:0]`：第一个读出数据；
- `rt_data[31:0]`：第二个读出数据。

实现方法呢，基本上就是雷霆大 MUX。

:::figure[GRF 模块实现]{#p3-grf-implementation}

```tikz GRF 模块数据通路实现图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  lbl/.style={font=\small\sffamily}
]

% === Left Inputs ===
\node[port, anchor=east] (in_addr) at (0, 1.55) {reg\_addr[4:0]};
\node[port, anchor=east] (in_we)   at (0, 2.55) {reg\_we};
\node[port, anchor=east] (in_wd)   at (0, -0.45) {reg\_wd[31:0]};

% === 5-to-32 Decoder ===
\draw[block] (1.0, 0.35) rectangle (2.3, 2.05);
\node[lbl, align=center] at (1.65, 1.2) {\textbf{5$\to$32}\\[-2pt]\scriptsize Decoder};
\node[font=\scriptsize\ttfamily] at (1.65, 1.9) {en};
\draw[wire] (in_we.east) -- (1.65, 2.55) -- (1.65, 2.05);
\draw[bus] (in_addr.east) -- (1.0, 1.55);

% === Register File (R0, R1, ..., R31) ===
% R0 (hardwired to 0)
\draw[block] (3.3, 2.1) rectangle (4.45, 2.7);
\node[font=\footnotesize\ttfamily] at (3.875, 2.4) {R0 = 0};

% R1
\draw[block] (3.3, 1.15) rectangle (4.45, 1.85);
\node[font=\small\ttfamily] at (3.95, 1.53) {R1};
\draw[line width=0.6pt] (3.75, 1.15) -- (3.875, 1.31) -- (4.0, 1.15);
\node[font=\tiny\ttfamily] at (3.46, 1.65) {en};
\node[font=\tiny\ttfamily] at (3.42, 1.35) {D};

% Vertical dots
\node at (3.875, 0.72) {$\vdots$};

% R31
\draw[block] (3.3, -0.3) rectangle (4.45, 0.4);
\node[font=\small\ttfamily] at (3.95, 0.08) {R31};
\draw[line width=0.6pt] (3.75, -0.3) -- (3.875, -0.14) -- (4.0, -0.3);
\node[font=\tiny\ttfamily] at (3.46, 0.2) {en};
\node[font=\tiny\ttfamily] at (3.42, -0.1) {D};

% Decoder outputs -> en of R1, R31
\draw[wire] (2.3, 1.65) -- (3.3, 1.65);
\node at (2.8, 0.95) {$\vdots$};
\draw[wire] (2.3, 0.7) -- (2.6, 0.7) -- (2.6, 0.2) -- (3.3, 0.2);

% reg_wd bus -> D of R1, R31 (with white halo over en crossing)
\draw[line width=0.9pt] (in_wd.east) -- (2.95, -0.45) -- (2.95, 0.05);
\draw[line width=2.4pt, white] (2.95, 0.08) -- (2.95, 0.32);
\draw[line width=0.9pt] (2.95, 0.05) -- (2.95, 1.35);
\draw[bus] (2.95, 1.35) -- (3.3, 1.35);
\draw[bus] (2.95, -0.1) -- (3.3, -0.1);
\fill (2.95, -0.1) circle (1.5pt);

% === Two 32-to-1 MUXes ===
% Top MUX (rs_data)
\draw[block] (6.3, 0.9) -- (6.3, 2.8) -- (7.35, 2.35) -- (7.35, 1.35) -- cycle;
\node[lbl, align=center] at (6.92, 1.85) {\scriptsize 32:1\\[-2pt]\scriptsize MUX};
\node[font=\tiny\ttfamily] at (6.44, 2.4) {0};
\node[font=\tiny\ttfamily] at (6.44, 1.95) {1};
\node[font=\tiny\ttfamily] at (6.44, 1.55) {$\vdots$};
\node[font=\tiny\ttfamily] at (6.46, 1.15) {31};

% Bottom MUX (rt_data)
\draw[block] (6.3, -1.3) -- (6.3, 0.6) -- (7.35, 0.15) -- (7.35, -0.85) -- cycle;
\node[lbl, align=center] at (6.92, -0.35) {\scriptsize 32:1\\[-2pt]\scriptsize MUX};
\node[font=\tiny\ttfamily] at (6.44, 0.2) {0};
\node[font=\tiny\ttfamily] at (6.44, -0.25) {1};
\node[font=\tiny\ttfamily] at (6.44, -0.65) {$\vdots$};
\node[font=\tiny\ttfamily] at (6.46, -1.05) {31};

% Register outputs -> both MUXes
% R0 (y=2.4)
\draw[bus] (4.45, 2.4) -- (6.3, 2.4);
\fill (4.95, 2.4) circle (1.5pt);
\draw[bus] (4.95, 2.4) -- (4.95, 0.2) -- (6.3, 0.2);

% R1 (y=1.5 -> top 1.95, bot -0.25)
\draw[line width=0.9pt] (4.45, 1.5) -- (5.3, 1.5);
\fill (5.3, 1.5) circle (1.5pt);
\draw[bus] (5.3, 1.5) -- (5.3, 1.95) -- (6.3, 1.95);
\draw[bus] (5.3, 1.5) -- (5.3, -0.25) -- (6.3, -0.25);

% R31 (y=0.05 -> top 1.15, bot -1.05)
\draw[line width=0.9pt] (4.45, 0.05) -- (5.65, 0.05);
\fill (5.65, 0.05) circle (1.5pt);
\draw[bus] (5.65, 0.05) -- (5.65, 1.15) -- (6.3, 1.15);
\draw[bus] (5.65, 0.05) -- (5.65, -1.05) -- (6.3, -1.05);

% MUX select inputs (rs[4:0], rt[4:0])
\node[port, anchor=south] (in_rs) at (6.825, 3.15) {rs[4:0]};
\draw[bus] (in_rs.south) -- (6.825, 2.575);

\node[port, anchor=north] (in_rt) at (6.825, -1.65) {rt[4:0]};
\draw[bus] (in_rt.north) -- (6.825, -1.075);

% === Right Outputs ===
\node[port, anchor=west] (out_rs) at (8.3, 1.85) {rs\_data[31:0]};
\node[port, anchor=west] (out_rt) at (8.3, -0.35) {rt\_data[31:0]};
\draw[bus] (7.35, 1.85) -- (out_rs.west);
\draw[bus] (7.35, -0.35) -- (out_rt.west);

\end{tikzpicture}
```

:::

### ALU

接下来是 ALU。ALU 本身逻辑很简单，但是在此之前，我们讲解一下如何方便地处理“某个输入选择多种可能的输出”这种东西。

当然，这种东西一般使用 MUX 实现，但是 MUX 的每个端口都对应不同的信号，这会导致你无法在 Logisim 中使用相同 label 的 tunnel 连接它们。要么你就得起十几个不同名字的 tunnel，要么你就得老老实实拉大电线——而这二者都不是我们希望的。

于是，我们需要隆重介绍三态（Tri-state）电路：一根电线除了高电平、低电平之外，还有一类状态就是“未驱动”，即没有任何外部电压去将其点位固定到高或者低。一根电线可以连接多个输入源，只要这些输入源中最多只有一个是被驱动的，这根电线就不会产生任何冲突错误。

我们可以使用 Logisim 中的 controlled buffer 来实现“开关”的功能：当 control 输入为高电平时，输出原样传递输入电平；否则，输出是未驱动状态。controlled buffer 的底层实现实际上是两个 MOS 管并联。

:::figure[Controlled buffer]{#p3-controlled-buffer}

```tikz Controlled buffer 元件外观与 CMOS 传输门原理图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  lbl/.style={font=\small\sffamily}
]

% ==========================================
% Left Column: Controlled Buffer Symbol
% ==========================================
\node[port, anchor=east] (sym_in) at (0.6, 0.0) {in};
\node[port, anchor=west] (sym_out) at (3.4, 0.0) {out};
\node[port, anchor=north] (sym_ctrl) at (2.0, -1.0) {ctrl};

% Buffer triangle
\draw[block] (1.5, -0.55) -- (1.5, 0.55) -- (2.55, 0.0) -- cycle;

% Connections
\draw[wire] (sym_in.east) -- (1.5, 0.0);
\draw[wire] (2.55, 0.0) -- (sym_out.west);
\draw[wire] (sym_ctrl.north) -- (2.0, -0.29);

\node[lbl] at (2.0, -1.95) {(a) Symbol};

% ==========================================
% Vertical Divider
% ==========================================
\draw[dashed, line width=0.5pt] (4.25, -2.1) -- (4.25, 1.8);

% ==========================================
% Right Column: Parallel MOS (Transmission Gate)
% ==========================================
\node[port, anchor=east] (tg_in) at (5.45, 0.0) {in};
\node[port, anchor=west] (tg_out) at (9.95, 0.0) {out};
\node[port, anchor=east] (tg_ctrl) at (5.45, -1.35) {ctrl};

% Input trunk & split
\coordinate (tg_split) at (6.35, 0.0);
\draw[line width=0.8pt] (tg_in.east) -- (tg_split);
\fill (tg_split) circle (1.5pt);

% --- Top Branch: PMOS ---
\draw[line width=0.8pt] (tg_split) -- (6.35, 0.8) -- (7.4, 0.8) -- (7.4, 0.96);
\draw[line width=0.8pt] (7.3, 0.96) -- (8.2, 0.96); % channel
\draw[line width=0.8pt] (8.1, 0.96) -- (8.1, 0.8) -- (9.15, 0.8) -- (9.15, 0.0);
\draw[line width=0.8pt] (7.3, 1.07) -- (8.2, 1.07); % gate bar
\draw[fill=white, line width=0.7pt] (7.75, 1.15) circle (2.2pt); % PMOS bubble
\node[font=\scriptsize\sffamily, anchor=west] at (8.3, 1.05) {PMOS};

% --- Bottom Branch: NMOS ---
\draw[line width=0.8pt] (tg_split) -- (6.35, -0.8) -- (7.4, -0.8) -- (7.4, -0.96);
\draw[line width=0.8pt] (7.3, -0.96) -- (8.2, -0.96); % channel
\draw[line width=0.8pt] (8.1, -0.96) -- (8.1, -0.8) -- (9.15, -0.8) -- (9.15, 0.0);
\draw[line width=0.8pt] (7.3, -1.07) -- (8.2, -1.07); % gate bar
\node[font=\scriptsize\sffamily, anchor=west] at (8.3, -1.05) {NMOS};

% Output merge
\fill (9.15, 0.0) circle (1.5pt);
\draw[wire] (9.15, 0.0) -- (tg_out.west);

% --- Control & Inverter ---
\draw[line width=0.8pt] (tg_ctrl.east) -- (7.75, -1.35) -- (7.75, -1.07);
\fill (5.85, -1.35) circle (1.5pt);

% Wire up to inverter (with white halo crossing tg_in)
\draw[line width=0.8pt] (5.85, -1.35) -- (5.85, -0.15);
\draw[line width=2.4pt, white] (5.85, -0.12) -- (5.85, 0.12);
\draw[line width=0.8pt] (5.85, -0.15) -- (5.85, 1.42) -- (6.45, 1.42);

% Inverter (NOT gate)
\draw[block] (6.45, 1.22) -- (6.45, 1.62) -- (6.85, 1.42) -- cycle;
\draw[fill=white, line width=0.7pt] (6.91, 1.42) circle (2.0pt);

% Inverter output to PMOS gate
\draw[line width=0.8pt] (6.97, 1.42) -- (7.75, 1.42) -- (7.75, 1.23);

\node[lbl] at (7.75, -1.95) {(b) CMOS Transmission Gate};

\end{tikzpicture}
```

:::

此外，我们还可以使用下拉（上拉）电阻，来设置电线未驱动时的“默认值”。

知道三态电路之后，我们就可以将所有待选择的信号都连到同一个线上，然后对于每个信号，用一个 controlled buffer 控制其是否有效即可。比如，下面是一个参考的 ALU 实现：

:::figure[ALU 模块实现]{#p3-alu-implementation}

```tikz ALU 模块三态总线实现示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  lbl/.style={font=\small\sffamily}
]

% Four ALU slices: (y_center, op_val, op_sym, in1, in2, desc)
\foreach \yc/\k/\sym/\ina/\inb/\desc in {
  3.6/0/{$+$}/alu\_A/alu\_B/{ADD: A + B},
  1.4/1/{$-$}/alu\_A/alu\_B/{SUB: A - B},
  -0.8/2/{$|$}/alu\_A/alu\_B/{OR: A | B},
  -3.0/3/{$\ll$}/alu\_B/16/{LUI: B << 16}
} {
  % Comparator (alu_op == k)
  \node[port, anchor=east] at (0.2, \yc + 0.55) {alu\_op};
  \draw[block] (0.9, \yc + 0.33) rectangle (1.9, \yc + 0.77);
  \node[font=\footnotesize\ttfamily] at (1.4, \yc + 0.55) {== \k};
  \draw[wire] (0.2, \yc + 0.55) -- (0.9, \yc + 0.55);

  % Operation unit
  \node[port, anchor=east] at (0.2, \yc + 0.02) {\ina};
  \node[port, anchor=east] at (0.2, \yc - 0.38) {\inb};
  \draw[block] (0.9, \yc - 0.55) rectangle (1.9, \yc + 0.18);
  \node[lbl] at (1.4, \yc - 0.185) {\sym};
  \draw[bus] (0.2, \yc + 0.02) -- (0.9, \yc + 0.02);
  \draw[bus] (0.2, \yc - 0.38) -- (0.9, \yc - 0.38);

  % Controlled buffer
  \draw[block] (2.8, \yc - 0.52) -- (2.8, \yc + 0.15) -- (3.55, \yc - 0.185) -- cycle;
  \draw[bus] (1.9, \yc - 0.185) -- (2.8, \yc - 0.185);
  \draw[wire] (1.9, \yc + 0.55) -- (3.15, \yc + 0.55) -- (3.15, \yc - 0.01);

  % Connect to shared alu_res bus at x = 4.4
  \draw[bus] (3.55, \yc - 0.185) -- (4.4, \yc - 0.185);
  \fill (4.4, \yc - 0.185) circle (1.6pt);

  % Slice description
  \node[font=\scriptsize\ttfamily, anchor=south west] at (2.05, \yc + 0.58) {\desc};
}

% Shared tri-state output bus (alu_res)
\draw[line width=1.1pt] (4.4, 3.415) -- (4.4, -3.185);
\fill (4.4, 0.2) circle (1.6pt);
\node[port, anchor=west] (out_data) at (5.4, 0.2) {alu\_res};
\draw[bus] (4.4, 0.2) -- (out_data.west);

% Pull-down resistor to 0
\draw[line width=0.8pt] (4.4, -3.185) -- (4.4, -3.55)
  -- (4.26, -3.62) -- (4.54, -3.74) -- (4.26, -3.86)
  -- (4.54, -3.98) -- (4.26, -4.10) -- (4.4, -4.17)
  -- (4.4, -4.45);
\node[font=\footnotesize\ttfamily, anchor=north] at (4.4, -4.45) {0};

\end{tikzpicture}
```

:::

### CTRL

最后，我们来到了 CTRL 模块。CTRL 模块是整个单周期 CPU 的核心组件，里面包含了所有指令的控制逻辑。

首先看看 CTRL 需要哪些输入和输出。输入中我们需要获取其他模块的产出结果，这就包含当前的 $\mathrm{PC}$ 值、指令拆分出的各个字段、寄存器堆的读取数据、DM 的读取数据等等。总结一下：

- `pc_data[31:0]`：当前 $\mathrm{PC}$；
- `opcode[5:0]`, `rs[4:0]`, `rt[4:0]`, `rd[4:0]`, `shamt[4:0]`, `funct[5:0]`, `imm[15:0]`, `jmm[25:0]`：指令的各个字段；
- `rs_data[31:0]`, `rt_data[31:0]`：GRF 读出的值；
- `mem_data[31:0]`：DM 读出的值；
- `alu_res[31:0]`：ALU 的计算结果。

至于输出信号，其实就是所有需要提供给其它模块的控制信号，包括：

- `reg_we`, `reg_addr[4:0]`, `reg_wd[31:0]`：控制写入 GRF 的信号；
- `mem_we`, `mem_addr[4:0]`, `mem_wd[31:0]`：控制 DM 读写的信号；
- `alu_op`, `alu_A[31:0]`, `alu_B[31:0]`：传递给 ALU 的操作类型和操作数；
- `pc_we`, `pc_wd[31:0]`：给 IFU 模块的 $\mathrm{PC}$ 写入控制。

在 CTRL 的内部实现，我们可以开始充分使用 ALU 中已经实践过的三态小技巧了。每一个输出信号都使用三态电路进行结果整合，用下拉电阻设置默认值 $0$。然后，对于每一个指令，我们都有一个相同的激活信号，这个激活信号的来源是 `opcode` 和 `funct` 与预设值的比较。我们将这个激活信号的电线围出一个框，表示框内是某个指令的组合逻辑，就得到了经典*绿框写法*：

:::figure[绿框]{#p3-green-box}

```tikz CTRL 模块绿框写法示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  gwire/.style={draw=green!65!black, line width=1.2pt}
]

% Left comparators: opcode == 00, funct == 00
\node[port, anchor=east] (in_op) at (0, 2.7) {opcode};
\draw[block] (0.55, 2.48) rectangle (1.55, 2.92);
\node[font=\footnotesize\ttfamily] at (1.05, 2.7) {== 00};
\draw[wire] (in_op.east) -- (0.55, 2.7);

\node[port, anchor=east] (in_fn) at (0, 2.0) {funct};
\draw[block] (0.55, 1.78) rectangle (1.55, 2.22);
\node[font=\footnotesize\ttfamily] at (1.05, 2.0) {== 00};
\draw[wire] (in_fn.east) -- (0.55, 2.0);

% AND gate
\draw[block] (2.3, 1.95) -- (2.7, 1.95) arc (-90:90:0.4) -- (2.3, 2.75) -- cycle;
\draw[wire] (1.55, 2.7) -- (1.9, 2.7) -- (1.9, 2.52) -- (2.3, 2.52);
\draw[wire] (1.55, 2.0) -- (1.9, 2.0) -- (1.9, 2.18) -- (2.3, 2.18);

% Green box wire loop
\draw[gwire] (0.0, -1.4) rectangle (9.2, 1.4);

% AND output -> green box
\draw[gwire] (3.1, 2.35) -- (3.65, 2.35) -- (3.65, 1.4);
\fill[green!65!black] (3.65, 1.4) circle (1.8pt);

% Template label
\node[font=\small\ttfamily, anchor=south east] at (9.2, 1.6) {NOP: TEMPLATE};

\end{tikzpicture}
```

:::

加指令的时候，我们只需要先复制一遍模板，修改 `opcode` 和 `funct` 的判断，然后在框里面填上组合逻辑，输出直接连到对应的 tunnel，然后前面用一个以激活信号作为控制电平的 controlled buffer 即可。

接下来是 P3 课下要求完成的指令的实现：

:::figure[ADD 指令实现]{#p3-ctrl-add}

```tikz ADD 指令控制逻辑示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  gwire/.style={draw=green!65!black, line width=1.1pt},
  gdrop/.style={draw=green!65!black, line width=0.8pt, ->}
]

% Activation: opcode == 00 AND funct == 20
\node[port, anchor=east] (in_op) at (0, 2.7) {opcode};
\draw[block] (0.55, 2.48) rectangle (1.55, 2.92);
\node[font=\footnotesize\ttfamily] at (1.05, 2.7) {== 00};
\draw[wire] (in_op.east) -- (0.55, 2.7);

\node[port, anchor=east] (in_fn) at (0, 2.0) {funct};
\draw[block] (0.55, 1.78) rectangle (1.55, 2.22);
\node[font=\footnotesize\ttfamily] at (1.05, 2.0) {== 20};
\draw[wire] (in_fn.east) -- (0.55, 2.0);

\draw[block] (2.3, 1.95) -- (2.7, 1.95) arc (-90:90:0.4) -- (2.3, 2.75) -- cycle;
\draw[wire] (1.55, 2.7) -- (1.9, 2.7) -- (1.9, 2.52) -- (2.3, 2.52);
\draw[wire] (1.55, 2.0) -- (1.9, 2.0) -- (1.9, 2.18) -- (2.3, 2.18);

% Green box
\draw[gwire] (0.0, -3.0) rectangle (10.4, 1.4);
\draw[gwire] (3.1, 2.35) -- (3.65, 2.35) -- (3.65, 1.4);
\fill[green!65!black] (3.65, 1.4) circle (1.8pt);

\node[font=\small\ttfamily, anchor=south east] at (10.4, 1.55) {ADD: rd <- rs + rt};

% Green drop lines
\foreach \xb/\y in {7.5/0.80, 7.05/0.15, 6.60/-0.50, 6.15/-1.15, 5.70/-1.80, 5.25/-2.45} {
  \fill[green!65!black] (\xb + 0.25, 1.4) circle (1.6pt);
  \draw[gdrop] (\xb + 0.25, 1.4) -- (\xb + 0.25, \y + 0.13);
}

% Buffer rows
\foreach \y/\xb/\inlbl/\outlbl in {
  0.80/7.50/{alu\_res}/{reg\_wd},
  0.15/7.05/rd/{reg\_addr},
  -0.50/6.60/1/{reg\_we},
  -1.15/6.15/0/{alu\_op},
  -1.80/5.70/{rs\_data}/{alu\_A},
  -2.45/5.25/{rt\_data}/{alu\_B}
} {
  \node[port, anchor=east] at (4.6, \y) {\inlbl};
  \draw[block] (\xb, \y - 0.22) -- (\xb, \y + 0.22) -- (\xb + 0.55, \y) -- cycle;
  \draw[bus] (4.6, \y) -- (\xb, \y);
  \node[port, anchor=west] at (8.55, \y) {\outlbl};
  \draw[bus] (\xb + 0.55, \y) -- (8.55, \y);
}

\end{tikzpicture}
```

:::

:::figure[SUB 指令实现]{#p3-ctrl-sub}

```tikz SUB 指令控制逻辑示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  gwire/.style={draw=green!65!black, line width=1.1pt},
  gdrop/.style={draw=green!65!black, line width=0.8pt, ->}
]

% Activation: opcode == 00 AND funct == 22
\node[port, anchor=east] (in_op) at (0, 2.7) {opcode};
\draw[block] (0.55, 2.48) rectangle (1.55, 2.92);
\node[font=\footnotesize\ttfamily] at (1.05, 2.7) {== 00};
\draw[wire] (in_op.east) -- (0.55, 2.7);

\node[port, anchor=east] (in_fn) at (0, 2.0) {funct};
\draw[block] (0.55, 1.78) rectangle (1.55, 2.22);
\node[font=\footnotesize\ttfamily] at (1.05, 2.0) {== 22};
\draw[wire] (in_fn.east) -- (0.55, 2.0);

\draw[block] (2.3, 1.95) -- (2.7, 1.95) arc (-90:90:0.4) -- (2.3, 2.75) -- cycle;
\draw[wire] (1.55, 2.7) -- (1.9, 2.7) -- (1.9, 2.52) -- (2.3, 2.52);
\draw[wire] (1.55, 2.0) -- (1.9, 2.0) -- (1.9, 2.18) -- (2.3, 2.18);

% Green box
\draw[gwire] (0.0, -3.0) rectangle (10.4, 1.4);
\draw[gwire] (3.1, 2.35) -- (3.65, 2.35) -- (3.65, 1.4);
\fill[green!65!black] (3.65, 1.4) circle (1.8pt);

\node[font=\small\ttfamily, anchor=south east] at (10.4, 1.55) {SUB: rd <- rs - rt};

% Green drop lines
\foreach \xb/\y in {7.5/0.80, 7.05/0.15, 6.60/-0.50, 6.15/-1.15, 5.70/-1.80, 5.25/-2.45} {
  \fill[green!65!black] (\xb + 0.25, 1.4) circle (1.6pt);
  \draw[gdrop] (\xb + 0.25, 1.4) -- (\xb + 0.25, \y + 0.13);
}

% Buffer rows
\foreach \y/\xb/\inlbl/\outlbl in {
  0.80/7.50/{alu\_res}/{reg\_wd},
  0.15/7.05/rd/{reg\_addr},
  -0.50/6.60/1/{reg\_we},
  -1.15/6.15/1/{alu\_op},
  -1.80/5.70/{rs\_data}/{alu\_A},
  -2.45/5.25/{rt\_data}/{alu\_B}
} {
  \node[port, anchor=east] at (4.6, \y) {\inlbl};
  \draw[block] (\xb, \y - 0.22) -- (\xb, \y + 0.22) -- (\xb + 0.55, \y) -- cycle;
  \draw[bus] (4.6, \y) -- (\xb, \y);
  \node[port, anchor=west] at (8.55, \y) {\outlbl};
  \draw[bus] (\xb + 0.55, \y) -- (8.55, \y);
}

\end{tikzpicture}
```

:::

:::figure[ORI 指令实现]{#p3-ctrl-ori}

```tikz ORI 指令控制逻辑示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  gwire/.style={draw=green!65!black, line width=1.1pt},
  gdrop/.style={draw=green!65!black, line width=0.8pt, ->}
]

% Activation: opcode == 0d
\node[port, anchor=east] (in_op) at (0, 2.3) {opcode};
\draw[block] (0.55, 2.08) rectangle (1.55, 2.52);
\node[font=\footnotesize\ttfamily] at (1.05, 2.3) {== 0d};
\draw[wire] (in_op.east) -- (0.55, 2.3);

% Green box
\draw[gwire] (0.0, -3.0) rectangle (10.4, 1.4);
\draw[gwire] (1.55, 2.3) -- (2.2, 2.3) -- (2.2, 1.4);
\fill[green!65!black] (2.2, 1.4) circle (1.8pt);

\node[font=\small\ttfamily, anchor=south east] at (10.4, 1.55) {ORI: rt <- rs | imm};

% Green drop lines
\foreach \xb/\y in {7.5/0.80, 7.05/0.15, 6.60/-0.50, 6.15/-1.15, 5.70/-1.80, 5.25/-2.45} {
  \fill[green!65!black] (\xb + 0.25, 1.4) circle (1.6pt);
  \draw[gdrop] (\xb + 0.25, 1.4) -- (\xb + 0.25, \y + 0.13);
}

% Rows 0..4
\foreach \y/\xb/\inlbl/\outlbl in {
  0.80/7.50/{alu\_res}/{reg\_wd},
  0.15/7.05/rt/{reg\_addr},
  -0.50/6.60/1/{reg\_we},
  -1.15/6.15/2/{alu\_op},
  -1.80/5.70/{rs\_data}/{alu\_A}
} {
  \node[port, anchor=east] at (4.6, \y) {\inlbl};
  \draw[block] (\xb, \y - 0.22) -- (\xb, \y + 0.22) -- (\xb + 0.55, \y) -- cycle;
  \draw[bus] (4.6, \y) -- (\xb, \y);
  \node[port, anchor=west] at (8.55, \y) {\outlbl};
  \draw[bus] (\xb + 0.55, \y) -- (8.55, \y);
}

% Row 5: imm -> ZeroExt -> alu_B
\node[port, anchor=east] (r5_imm) at (2.8, -2.45) {imm};
\draw[block] (3.25, -2.67) rectangle (4.4, -2.23);
\node[font=\scriptsize\sffamily] at (3.825, -2.45) {ZeroExt};
\draw[bus] (r5_imm.east) -- (3.25, -2.45);
\draw[block] (5.25, -2.67) -- (5.25, -2.23) -- (5.8, -2.45) -- cycle;
\draw[bus] (4.4, -2.45) -- (5.25, -2.45);
\node[port, anchor=west] at (8.55, -2.45) {alu\_B};
\draw[bus] (5.8, -2.45) -- (8.55, -2.45);

\end{tikzpicture}
```

:::

:::figure[LUI 指令实现]{#p3-ctrl-lui}

```tikz LUI 指令控制逻辑示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  gwire/.style={draw=green!65!black, line width=1.1pt},
  gdrop/.style={draw=green!65!black, line width=0.8pt, ->}
]

% Activation: opcode == 0f
\node[port, anchor=east] (in_op) at (0, 2.3) {opcode};
\draw[block] (0.55, 2.08) rectangle (1.55, 2.52);
\node[font=\footnotesize\ttfamily] at (1.05, 2.3) {== 0f};
\draw[wire] (in_op.east) -- (0.55, 2.3);

% Green box
\draw[gwire] (0.0, -1.1) rectangle (10.4, 1.4);
\draw[gwire] (1.55, 2.3) -- (2.2, 2.3) -- (2.2, 1.4);
\fill[green!65!black] (2.2, 1.4) circle (1.8pt);

\node[font=\small\ttfamily, anchor=south east] at (10.4, 1.55) {LUI: rt <- imm << 16};

% Green drop lines
\foreach \xb/\y in {7.5/0.80, 7.05/0.15, 6.60/-0.50} {
  \fill[green!65!black] (\xb + 0.25, 1.4) circle (1.6pt);
  \draw[gdrop] (\xb + 0.25, 1.4) -- (\xb + 0.25, \y + 0.13);
}

% Row 0: imm -> << 16 -> reg_wd
\node[port, anchor=east] (r0_imm) at (3.0, 0.80) {imm};
\draw[block] (3.45, 0.58) rectangle (4.45, 1.02);
\node[font=\scriptsize\ttfamily] at (3.95, 0.80) {<< 16};
\draw[bus] (r0_imm.east) -- (3.45, 0.80);
\draw[block] (7.50, 0.58) -- (7.50, 1.02) -- (8.05, 0.80) -- cycle;
\draw[bus] (4.45, 0.80) -- (7.50, 0.80);
\node[port, anchor=west] at (8.55, 0.80) {reg\_wd};
\draw[bus] (8.05, 0.80) -- (8.55, 0.80);

% Rows 1..2
\foreach \y/\xb/\inlbl/\outlbl in {
  0.15/7.05/rt/{reg\_addr},
  -0.50/6.60/1/{reg\_we}
} {
  \node[port, anchor=east] at (4.6, \y) {\inlbl};
  \draw[block] (\xb, \y - 0.22) -- (\xb, \y + 0.22) -- (\xb + 0.55, \y) -- cycle;
  \draw[bus] (4.6, \y) -- (\xb, \y);
  \node[port, anchor=west] at (8.55, \y) {\outlbl};
  \draw[bus] (\xb + 0.55, \y) -- (8.55, \y);
}

\end{tikzpicture}
```

:::

:::figure[LW 指令实现]{#p3-ctrl-lw}

```tikz LW 指令控制逻辑示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  gwire/.style={draw=green!65!black, line width=1.1pt},
  gdrop/.style={draw=green!65!black, line width=0.8pt, ->}
]

% Activation: opcode == 23
\node[port, anchor=east] (in_op) at (0, 2.3) {opcode};
\draw[block] (0.55, 2.08) rectangle (1.55, 2.52);
\node[font=\footnotesize\ttfamily] at (1.05, 2.3) {== 23};
\draw[wire] (in_op.east) -- (0.55, 2.3);

% Green box
\draw[gwire] (0.0, -3.65) rectangle (10.4, 1.4);
\draw[gwire] (1.55, 2.3) -- (2.2, 2.3) -- (2.2, 1.4);
\fill[green!65!black] (2.2, 1.4) circle (1.8pt);

\node[font=\small\ttfamily, anchor=south east] at (10.4, 1.55) {LW: rt <- M[rs + imm]};

% Green drop lines
\foreach \xb/\y in {7.5/0.80, 7.05/0.15, 6.60/-0.50, 6.15/-1.15, 5.70/-1.80, 5.25/-2.45, 4.80/-3.10} {
  \fill[green!65!black] (\xb + 0.25, 1.4) circle (1.6pt);
  \draw[gdrop] (\xb + 0.25, 1.4) -- (\xb + 0.25, \y + 0.13);
}

% Rows 0..5
\foreach \y/\xb/\inlbl/\outlbl in {
  0.80/7.50/{mem\_data}/{reg\_wd},
  0.15/7.05/rt/{reg\_addr},
  -0.50/6.60/1/{reg\_we},
  -1.15/6.15/{alu\_res}/{mem\_addr},
  -1.80/5.70/0/{alu\_op},
  -2.45/5.25/{rs\_data}/{alu\_A}
} {
  \node[port, anchor=east] at (4.4, \y) {\inlbl};
  \draw[block] (\xb, \y - 0.22) -- (\xb, \y + 0.22) -- (\xb + 0.55, \y) -- cycle;
  \draw[bus] (4.4, \y) -- (\xb, \y);
  \node[port, anchor=west] at (8.55, \y) {\outlbl};
  \draw[bus] (\xb + 0.55, \y) -- (8.55, \y);
}

% Row 6: imm -> SignExt -> alu_B
\node[port, anchor=east] (r6_imm) at (2.4, -3.10) {imm};
\draw[block] (2.85, -3.32) rectangle (4.0, -2.88);
\node[font=\scriptsize\sffamily] at (3.425, -3.10) {SignExt};
\draw[bus] (r6_imm.east) -- (2.85, -3.10);
\draw[block] (4.80, -3.32) -- (4.80, -2.88) -- (5.35, -3.10) -- cycle;
\draw[bus] (4.0, -3.10) -- (4.80, -3.10);
\node[port, anchor=west] at (8.55, -3.10) {alu\_B};
\draw[bus] (5.35, -3.10) -- (8.55, -3.10);

\end{tikzpicture}
```

:::

:::figure[SW 指令实现]{#p3-ctrl-sw}

```tikz SW 指令控制逻辑示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  gwire/.style={draw=green!65!black, line width=1.1pt},
  gdrop/.style={draw=green!65!black, line width=0.8pt, ->}
]

% Activation: opcode == 2b
\node[port, anchor=east] (in_op) at (0, 2.3) {opcode};
\draw[block] (0.55, 2.08) rectangle (1.55, 2.52);
\node[font=\footnotesize\ttfamily] at (1.05, 2.3) {== 2b};
\draw[wire] (in_op.east) -- (0.55, 2.3);

% Green box
\draw[gwire] (0.0, -3.0) rectangle (10.4, 1.4);
\draw[gwire] (1.55, 2.3) -- (2.2, 2.3) -- (2.2, 1.4);
\fill[green!65!black] (2.2, 1.4) circle (1.8pt);

\node[font=\small\ttfamily, anchor=south east] at (10.4, 1.55) {SW: M[rs + imm] <- rt};

% Green drop lines
\foreach \xb/\y in {7.5/0.80, 7.05/0.15, 6.60/-0.50, 6.15/-1.15, 5.70/-1.80, 5.25/-2.45} {
  \fill[green!65!black] (\xb + 0.25, 1.4) circle (1.6pt);
  \draw[gdrop] (\xb + 0.25, 1.4) -- (\xb + 0.25, \y + 0.13);
}

% Rows 0..4
\foreach \y/\xb/\inlbl/\outlbl in {
  0.80/7.50/{rt\_data}/{mem\_wd},
  0.15/7.05/1/{mem\_we},
  -0.50/6.60/{alu\_res}/{mem\_addr},
  -1.15/6.15/0/{alu\_op},
  -1.80/5.70/{rs\_data}/{alu\_A}
} {
  \node[port, anchor=east] at (4.6, \y) {\inlbl};
  \draw[block] (\xb, \y - 0.22) -- (\xb, \y + 0.22) -- (\xb + 0.55, \y) -- cycle;
  \draw[bus] (4.6, \y) -- (\xb, \y);
  \node[port, anchor=west] at (8.55, \y) {\outlbl};
  \draw[bus] (\xb + 0.55, \y) -- (8.55, \y);
}

% Row 5: imm -> SignExt -> alu_B
\node[port, anchor=east] (r5_imm) at (2.8, -2.45) {imm};
\draw[block] (3.25, -2.67) rectangle (4.4, -2.23);
\node[font=\scriptsize\sffamily] at (3.825, -2.45) {SignExt};
\draw[bus] (r5_imm.east) -- (3.25, -2.45);
\draw[block] (5.25, -2.67) -- (5.25, -2.23) -- (5.8, -2.45) -- cycle;
\draw[bus] (4.4, -2.45) -- (5.25, -2.45);
\node[port, anchor=west] at (8.55, -2.45) {alu\_B};
\draw[bus] (5.8, -2.45) -- (8.55, -2.45);

\end{tikzpicture}
```

:::

:::figure[BEQ 指令实现]{#p3-ctrl-beq}

```tikz BEQ 指令控制逻辑示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.9pt, ->},
  block/.style={draw=black, fill=white, line width=0.8pt},
  port/.style={font=\small\ttfamily},
  gwire/.style={draw=green!65!black, line width=1.1pt},
  gdrop/.style={draw=green!65!black, line width=0.8pt, ->}
]

% Activation: opcode == 04
\node[port, anchor=east] (in_op) at (0, 2.3) {opcode};
\draw[block] (0.55, 2.08) rectangle (1.55, 2.52);
\node[font=\footnotesize\ttfamily] at (1.05, 2.3) {== 04};
\draw[wire] (in_op.east) -- (0.55, 2.3);

% Green box
\draw[gwire] (0.0, -2.5) rectangle (10.2, 1.4);
\draw[gwire] (1.55, 2.3) -- (2.2, 2.3) -- (2.2, 1.4);
\fill[green!65!black] (2.2, 1.4) circle (1.8pt);

\node[font=\small\ttfamily, anchor=south east] at (10.2, 1.55) {BEQ: pc <- pc + 4 + SignExt(imm << 2)};

% Row 0: pc_data + 4 + SignExt(imm << 2) -> pc_wd
\node[port, anchor=east] (r0_imm) at (1.1, 0.85) {imm};
\draw[block] (1.5, 0.65) rectangle (2.35, 1.05);
\node[font=\scriptsize\ttfamily] at (1.925, 0.85) {<< 2};
\draw[bus] (r0_imm.east) -- (1.5, 0.85);

\draw[block] (2.65, 0.63) rectangle (3.75, 1.07);
\node[font=\scriptsize\sffamily] at (3.2, 0.85) {SignExt};
\draw[bus] (2.35, 0.85) -- (2.65, 0.85);

\node[port, anchor=east] (r0_pc) at (1.8, 0.15) {pc\_data};
\draw[block] (2.2, -0.05) rectangle (2.9, 0.35);
\node[font=\small] at (2.55, 0.15) {$+$};
\draw[bus] (r0_pc.east) -- (2.2, 0.15);
\node[font=\scriptsize\ttfamily, anchor=east] (r0_c4) at (1.8, -0.22) {0x4};
\draw[wire] (r0_c4.east) -- (2.0, -0.22) -- (2.0, 0.05) -- (2.2, 0.05);

\draw[block] (4.2, 0.35) rectangle (4.9, 0.85);
\node[font=\small] at (4.55, 0.6) {$+$};
\draw[bus] (3.75, 0.85) -- (3.95, 0.85) -- (3.95, 0.72) -- (4.2, 0.72);
\draw[bus] (2.9, 0.15) -- (3.95, 0.15) -- (3.95, 0.48) -- (4.2, 0.48);

% Green drop lines
\foreach \xb/\yb in {7.7/0.60, 7.25/-0.05, 6.80/-0.70, 6.35/-1.35, 5.90/-2.00} {
  \fill[green!65!black] (\xb + 0.25, 1.4) circle (1.6pt);
  \draw[gdrop] (\xb + 0.25, 1.4) -- (\xb + 0.25, \yb + 0.13);
}

% Row 0 buffer & out
\draw[block] (7.7, 0.60 - 0.22) -- (7.7, 0.60 + 0.22) -- (8.25, 0.60) -- cycle;
\draw[bus] (4.9, 0.60) -- (7.7, 0.60);
\node[port, anchor=west] at (8.75, 0.60) {pc\_wd};
\draw[bus] (8.25, 0.60) -- (8.75, 0.60);

% Rows 1..4
\foreach \y/\xb/\inlbl/\outlbl in {
  -0.05/7.25/{alu\_res[0]}/{pc\_we},
  -0.70/6.80/4/{alu\_op},
  -1.35/6.35/{rs\_data}/{alu\_A},
  -2.00/5.90/{rt\_data}/{alu\_B}
} {
  \node[port, anchor=east] at (5.3, \y) {\inlbl};
  \draw[block] (\xb, \y - 0.22) -- (\xb, \y + 0.22) -- (\xb + 0.55, \y) -- cycle;
  \draw[bus] (5.3, \y) -- (\xb, \y);
  \node[port, anchor=west] at (8.75, \y) {\outlbl};
  \draw[bus] (\xb + 0.55, \y) -- (8.75, \y);
}

\end{tikzpicture}
```

:::

后续课上加指令也是完全一样的套路，直接题目说要加什么就直接加什么即可。

### 顶层连接

现在，让我们把之前的内容结合起来！

:::figure[MIPS 单周期 CPU 顶层连接]{#p3-toplevel}

```tikz MIPS 单周期 CPU 顶层模块连接示意图
\usetikzlibrary{arrows.meta,positioning}
\begin{tikzpicture}[
  >=Stealth,
  line width=0.7pt,
  wire/.style={draw=black, ->},
  bus/.style={draw=black, line width=0.8pt, ->},
  block/.style={draw=black, fill=white, line width=0.9pt},
  port/.style={font=\tiny\ttfamily},
  mod/.style={font=\small\sffamily\bfseries}
]

% ==========================================
% Modules
% ==========================================
% IFU
\draw[block] (1.2, 2.9) rectangle (3.2, 4.6);
\node[mod] at (2.2, 3.85) {IFU};
\draw[line width=0.6pt] (2.08, 2.9) -- (2.2, 3.06) -- (2.32, 2.9);
\node[port, anchor=west] at (1.25, 4.1) {pc\_we};
\node[port, anchor=west] at (1.25, 3.5) {pc\_wd};
\node[port, anchor=east] at (3.15, 4.3) {pc\_data};
\node[port, anchor=east] at (3.15, 3.6) {instr};

% DEC
\draw[block] (4.1, 1.65) rectangle (6.0, 4.2);
\node[mod] at (4.85, 2.75) {DEC};
\node[port, anchor=west] at (4.15, 3.6) {instr};
\foreach \y/\name in {
  4.0/opcode, 3.7/rs, 3.4/rt, 3.1/rd, 2.8/shamt, 2.5/funct, 2.2/imm, 1.9/jmm
} {
  \node[port, anchor=east] at (5.95, \y) {\name};
}

% GRF
\draw[block] (7.4, -0.5) rectangle (9.65, 1.65);
\node[mod] at (8.7, 0.35) {GRF};
\draw[line width=0.6pt] (8.4, -0.5) -- (8.525, -0.34) -- (8.65, -0.5);
\node[port, anchor=west] at (7.45, 1.35) {rs};
\node[port, anchor=west] at (7.45, 1.05) {rt};
\node[port, anchor=west] at (7.45, 0.55) {reg\_we};
\node[port, anchor=west] at (7.45, 0.25) {reg\_addr};
\node[port, anchor=west] at (7.45, -0.05) {reg\_wd};
\node[port, anchor=east] at (9.6, 1.25) {rs\_data};
\node[port, anchor=east] at (9.6, 0.85) {rt\_data};

% DM
\draw[block] (1.2, -1.7) rectangle (3.75, -0.1);
\node[mod] at (2.55, -0.5) {DM};
\draw[line width=0.6pt] (2.35, -1.7) -- (2.475, -1.54) -- (2.6, -1.7);
\node[port, anchor=west] at (1.25, -0.4) {mem\_we};
\node[port, anchor=west] at (1.25, -0.85) {mem\_addr};
\node[port, anchor=west] at (1.25, -1.3) {mem\_wd};
\node[port, anchor=east] at (3.7, -0.95) {mem\_data};

% CTRL
\draw[block] (10.7, 0.4) rectangle (13.9, 4.55);
\node[mod] at (12.3, 2.5) {CTRL};
% CTRL Left Inputs
\foreach \y/\name in {
  4.3/pc\_data, 4.0/opcode, 3.7/rs, 3.4/rt, 3.1/rd, 2.8/shamt, 2.5/funct, 2.2/imm, 1.9/jmm,
  1.55/rs\_data, 1.25/rt\_data, 0.95/mem\_data, 0.65/alu\_res
} {
  \node[port, anchor=west] at (10.75, \y) {\name};
}
% CTRL Right Outputs
\foreach \y/\name in {
  4.35/pc\_we, 4.05/pc\_wd,
  3.55/mem\_we, 3.25/mem\_addr, 2.95/mem\_wd,
  2.45/reg\_we, 2.15/reg\_addr, 1.85/reg\_wd,
  1.35/alu\_op, 1.05/alu\_A, 0.75/alu\_B
} {
  \node[port, anchor=east] at (13.85, \y) {\name};
}

% ALU
\draw[block] (11.2, -1.35) rectangle (13.6, -0.05);
\node[mod] at (12.4, -0.35) {ALU};
\node[port, anchor=west] at (11.25, -0.35) {alu\_op};
\node[port, anchor=west] at (11.25, -0.70) {alu\_A};
\node[port, anchor=west] at (11.25, -1.05) {alu\_B};
\node[port, anchor=east] at (13.55, -0.70) {alu\_res};

% ==========================================
% Connections
% ==========================================
% IFU -> DEC (instr)
\draw[bus] (3.2, 3.6) -- (4.1, 3.6);

% IFU -> CTRL (pc_data)
\draw[bus] (3.2, 4.3) -- (10.7, 4.3);

% DEC -> CTRL (8 fields)
\foreach \y in {4.0, 3.7, 3.4, 3.1, 2.8, 2.5, 2.2, 1.9} {
  \draw[bus] (6.0, \y) -- (10.7, \y);
}

% DEC -> GRF (rs, rt taps)
\fill (6.75, 3.7) circle (1.5pt);
\draw[bus] (6.75, 3.7) -- (6.75, 1.35) -- (7.4, 1.35);
\fill (6.45, 3.4) circle (1.5pt);
\draw[bus] (6.45, 3.4) -- (6.45, 1.05) -- (7.4, 1.05);

% GRF -> CTRL (rs_data, rt_data)
\draw[bus] (9.65, 1.25) -- (10.05, 1.25) -- (10.05, 1.55) -- (10.7, 1.55);
\draw[bus] (9.65, 0.85) -- (10.22, 0.85) -- (10.22, 1.25) -- (10.7, 1.25);

% DM -> CTRL (mem_data)
\draw[bus] (3.75, -0.95) -- (10.4, -0.95) -- (10.4, 0.95) -- (10.7, 0.95);

% ALU -> CTRL (alu_res)
\draw[bus] (13.6, -0.70) -- (13.85, -0.70) -- (13.85, 0.20) -- (10.55, 0.20) -- (10.55, 0.65) -- (10.7, 0.65);

% CTRL -> ALU (alu_op, alu_A, alu_B)
\draw[bus] (13.9, 1.35) -- (14.2, 1.35) -- (14.2, -1.65) -- (10.95, -1.65) -- (10.95, -0.35) -- (11.2, -0.35);
\draw[bus] (13.9, 1.05) -- (14.45, 1.05) -- (14.45, -1.90) -- (10.70, -1.90) -- (10.70, -0.70) -- (11.2, -0.70);
\draw[bus] (13.9, 0.75) -- (14.70, 0.75) -- (14.70, -2.15) -- (10.45, -2.15) -- (10.45, -1.05) -- (11.2, -1.05);

% CTRL -> GRF (reg_we, reg_addr, reg_wd)
\draw[bus] (13.9, 2.45) -- (14.95, 2.45) -- (14.95, -2.40) -- (6.95, -2.40) -- (6.95, 0.55) -- (7.4, 0.55);
\draw[bus] (13.9, 2.15) -- (15.20, 2.15) -- (15.20, -2.65) -- (6.70, -2.65) -- (6.70, 0.25) -- (7.4, 0.25);
\draw[bus] (13.9, 1.85) -- (15.45, 1.85) -- (15.45, -2.90) -- (6.45, -2.90) -- (6.45, -0.05) -- (7.4, -0.05);

% CTRL -> IFU (pc_we, pc_wd)
\draw[bus] (13.9, 4.35) -- (14.2, 4.35) -- (14.2, 4.95) -- (0.85, 4.95) -- (0.85, 4.1) -- (1.2, 4.1);
\draw[bus] (13.9, 4.05) -- (14.45, 4.05) -- (14.45, 5.20) -- (0.60, 5.20) -- (0.60, 3.5) -- (1.2, 3.5);

% CTRL -> DM (mem_we, mem_addr, mem_wd)
\draw[bus] (13.9, 3.55) -- (14.70, 3.55) -- (14.70, 5.45) -- (0.35, 5.45) -- (0.35, -0.4) -- (1.2, -0.4);
\draw[bus] (13.9, 3.25) -- (14.95, 3.25) -- (14.95, 5.70) -- (0.10, 5.70) -- (0.10, -0.85) -- (1.2, -0.85);
\draw[bus] (13.9, 2.95) -- (15.20, 2.95) -- (15.20, 5.95) -- (-0.15, 5.95) -- (-0.15, -1.3) -- (1.2, -1.3);

\end{tikzpicture}
```

:::

恭喜你通关 P3。

## P4

P4 和 P3 没有什么本质区别，基本上只需要将 Logisim 直接翻译成 Verilog 即可。

在实现 Verilog 的时候有一些小技巧：

- 比起直接用 `assign` 处理组合逻辑，使用 `always @(*)` 块通常可以完美替代，并且更加方便；
- Verilog 具有强大的综合能力，你可以放心使用循环、分支、阻塞赋值等特性；
- 使用宏可以很方便地简化代码，增强可读性。

### IFU

在 Verilog 中，你不需要考虑复杂的寄存器连线了，基本上直接把 `reg` 变量当作 C 语言中的变量用即可。同时，ROM 元件也只需要一个简单的 `reg` 数组即可。

```verilog
module IFU(
    input clk,
    input reset,
    input we,
    input [31:0] wd,
    output reg [31:0] pc,
    output [31:0] instr
    );

    reg [31:0] mem[0:4095];

    assign instr = mem[pc[13:2]];

	initial $readmemh("code.txt", mem);

    always @(posedge clk) begin
        if (reset) begin
            pc <= 32'h00003000;
        end else if (we) begin
            pc <= wd;
        end else begin
            pc <= pc + 4;
        end
    end
endmodule
```

### DM

同样，使用 `reg` 数组实现 RAM。

```verilog
module DM(
    input clk,
    input reset,
	input [31:0] pc,
    input we,
    input [31:0] addr,
    input [31:0] wd,
    output [31:0] data
    );

    reg [31:0] mem[0:3071];
    integer i;

    assign data = mem[addr[13:2]];

    always @(posedge clk) begin
        if (reset) begin
            for (i = 0; i < 3072; i = i + 1) mem[i] <= 0;
        end else if (we) begin
            mem[addr[13:2]] <= wd;
            $display("@%h: *%h <= %h", pc, addr, wd);
        end
    end
endmodule
```

### GRF

很搞笑的一点是，做到现在你会发现，IFU、DM、GRF 并没有什么很大的区别。

```verilog
module GRF(
    input clk,
    input reset,
	input [31:0] pc,
    input we,
    input [4:0] rs,
    input [4:0] rt,
    input [4:0] rd,
    input [31:0] wd,
    output [31:0] rs_data,
    output [31:0] rt_data
    );

    reg [31:0] regs[0:31];
    integer i;

    assign rs_data = regs[rs];
    assign rt_data = regs[rt];

    always @(posedge clk) begin
        if (reset) begin
            for (i = 0; i < 32; i = i + 1) regs[i] <= 0;
        end else if (we && rd != 0) begin
            regs[rd] <= wd;
            $display("@%h: $%d <= %h", pc, rd, wd);
        end
    end
endmodule
```

### ALU

在定义 ALU 之前，我们需要使用一套编码来定义 ALU 的操作码，我们可以使用宏来获得更好的语义友好度。新建一个文件 `defines.vh` 用来存放宏定义：

```verilog
`define ALU_ADD 4'd0
`define ALU_SUB 4'd1
`define ALU_AND 4'd2
`define ALU_OR  4'd3
`define ALU_XOR 4'd4
```

然后在其他源文件中，使用 `` `include "defines.vh" `` 来引入这些内容。

```verilog
`include "defines.vh"

module ALU(
    input [3:0] op,
    input [31:0] a,
    input [31:0] b,
    output reg [31:0] res
    );

    always @(*) begin
        case (op)
            `ALU_ADD: res = a + b;
            `ALU_SUB: res = a - b;
            `ALU_AND: res = a & b;
            `ALU_OR: res = a | b;
            `ALU_XOR: res = a ^ b;
            default: res = 0;
        endcase
    end
endmodule
```

这里要留一个默认值的原因是，若不留默认值，Verilog 会要求 `res` 保持原值，这回综合出锁存器。而我们希望能综合到一个纯粹的组合逻辑。

### CTRL

诶？DEC 模块呢？

是这样的先生，因为在 Verilog 里面拆线实在是太若只了，所以我们不需要一个额外的模块，直接内嵌到 CTRL 就行了。

```verilog
`include "defines.vh"

module CTRL(
    input [31:0] pc,
    input [31:0] instr,
    input [31:0] rs_data,
    input [31:0] rt_data,
    input [31:0] mem_data,
	input [31:0] alu_data,
	output reg [3:0] alu_op,
	output reg [31:0] alu_a,
	output reg [31:0] alu_b,
    output reg [4:0] reg_addr,
    output reg reg_we,
    output reg [31:0] reg_wd,
    output reg [31:0] mem_addr,
    output reg mem_we,
    output reg [31:0] mem_wd,
    output reg pc_we,
    output reg [31:0] pc_wd
    );

    wire [5:0] opcode = instr[31:26];
    wire [4:0] rs = instr[25:21];
    wire [4:0] rt = instr[20:16];
    wire [4:0] rd = instr[15:11];
    wire [4:0] shamt = instr[10:6];
    wire [5:0] funct = instr[5:0];
    wire [15:0] imm = instr[15:0];
    wire [25:0] jmm = instr[25:0];

    wire [31:0] imm_zero_ext = {{16{1'b0}}, imm};
    wire [31:0] imm_sign_ext = {{16{imm[15]}}, imm};
    wire [31:0] pc4 = pc + 4;

    always @(*) begin
        alu_op = 0;
        alu_a = 0;
        alu_b = 0;
        reg_addr = 0;
        reg_we = 0;
        reg_wd = 0;
        mem_addr = 0;
        mem_we = 0;
        mem_wd = 0;
        pc_we = 0;
        pc_wd = 0;

        case (opcode)
            6'b000000: case (funct) // special
                6'b100000: begin // add
                    alu_op = `ALU_ADD;
                    alu_a = rs_data;
                    alu_b = rt_data;
                    reg_addr = rd;
                    reg_we = 1;
                    reg_wd = alu_data;
                end
                6'b100010: begin // sub
                    alu_op = `ALU_SUB;
                    alu_a = rs_data;
                    alu_b = rt_data;
                    reg_addr = rd;
                    reg_we = 1;
                    reg_wd = alu_data;
                end
                6'b001000: begin // jr
                    pc_we = 1;
                    pc_wd = rs_data;
                end
            endcase
            6'b001101: begin // ori
                alu_op = `ALU_OR;
                alu_a = rs_data;
                alu_b = imm_zero_ext;
                reg_addr = rt;
                reg_we = 1;
                reg_wd = alu_data;
            end
            6'b100011: begin // lw
                mem_addr = rs_data + imm_sign_ext;
                reg_addr = rt;
                reg_we = 1;
                reg_wd = mem_data;
            end
            6'b101011: begin // sw
                mem_addr = rs_data + imm_sign_ext;
                mem_we = 1;
                mem_wd = rt_data;
            end
            6'b001111: begin // lui
                reg_addr = rt;
                reg_we = 1;
                reg_wd = {imm, {16{1'b0}}};
            end
            6'b000100: begin // beq
                pc_we = (rs_data == rt_data);
                pc_wd = pc4 + (imm_sign_ext << 2);
            end
            6'b000011: begin // jal
                reg_addr = 31;
                reg_we = 1;
                reg_wd = pc4;
                pc_we = 1;
                pc_wd = {pc4[31:28], jmm, 2'b00};
            end
        endcase
    end
endmodule
```

### 顶层连接

最后，让我们把它们连接起来！

```verilog
module mips(
    input clk,
    input reset
    );

    wire [31:0] pc, instr;
    wire [31:0] rs_data, rt_data, mem_data, alu_data;
    wire [3:0] alu_op;
    wire [31:0] alu_a, alu_b;
    wire [4:0] reg_addr;
    wire reg_we;
    wire [31:0] reg_wd;
    wire [31:0] mem_addr;
    wire mem_we;
    wire [31:0] mem_wd;
    wire pc_we;
    wire [31:0] pc_wd;

    IFU ifu(
        .clk(clk),
        .reset(reset),
        .we(pc_we),
        .wd(pc_wd),
        .pc(pc),
        .instr(instr)
    );

    DM dm(
        .clk(clk),
        .reset(reset),
        .pc(pc),
        .we(mem_we),
        .addr(mem_addr),
        .wd(mem_wd),
        .data(mem_data)
    );

    GRF grf(
        .clk(clk),
        .reset(reset),
        .pc(pc),
        .we(reg_we),
        .rs(instr[25:21]),
        .rt(instr[20:16]),
        .rd(reg_addr),
        .wd(reg_wd),
        .rs_data(rs_data),
        .rt_data(rt_data)
    );

    ALU alu(
        .op(alu_op),
        .a(alu_a),
        .b(alu_b),
        .res(alu_data)
    );

    CTRL ctrl(
        .pc(pc),
        .instr(instr),
        .rs_data(rs_data),
        .rt_data(rt_data),
        .mem_data(mem_data),
        .alu_data(alu_data),
        .alu_op(alu_op),
        .alu_a(alu_a),
        .alu_b(alu_b),
        .reg_addr(reg_addr),
        .reg_we(reg_we),
        .reg_wd(reg_wd),
        .mem_addr(mem_addr),
        .mem_we(mem_we),
        .mem_wd(mem_wd),
        .pc_we(pc_we),
        .pc_wd(pc_wd)
    );
endmodule
```

恭喜你通关 P4……？

### 加指令练习

我们简单讲一下 P4 的加指令。

> `bibsrt` 指令（R 型）
> 
> 将 `GRF[rt]` 按照 $4$ 位切成 $8$ 段，形成一个长度为 $8$ 的序列。若 `rs` 中包含奇数个 $1$，将序列小到大排序；否则，将序列从大到小排序。然后将排序后的序列重新拼接成字，写入 `GRF[rd]`。

这是一个算术运算类型的指令，我们只需要在 ALU 中增加一个运算即可。假设 `alu_a` 传 `rs`（注意不是 `GRF[rs]`），`alu_b` 传 `GRF[rt]`，我们只需要做一个选择排序即可：

```verilog
`include "defines.vh"

module ALU(
    input [3:0] op,
    input [31:0] a,
    input [31:0] b,
    output reg [31:0] res
    );

    integer i, j, tmp;
    integer arr[0:7];

    always @(*) begin
        case (op)
            `ALU_ADD: res = a + b;
            `ALU_SUB: res = a - b;
            `ALU_AND: res = a & b;
            `ALU_OR: res = a | b;
            `ALU_XOR: res = a ^ b;
            `ALU_BIBSRT: begin // 增加的部分
                for (i = 0; i < 8; i = i + 1) arr[i] = b[4 * i +: 4];
                if ((^a) == 1) begin
                    // increasing
                    for (i = 0; i < 8; i = i + 1) begin
                        for (j = i + 1; j < 8; j = j + 1) begin
                            if (arr[i] > arr[j]) begin
                                tmp = arr[i];
                                arr[i] = arr[j];
                                arr[j] = tmp;
                            end
                        end
                    end
                end else begin
                    // decreasing
                    for (i = 0; i < 8; i = i + 1) begin
                        for (j = i + 1; j < 8; j = j + 1) begin
                            if (arr[i] < arr[j]) begin
                                tmp = arr[i];
                                arr[i] = arr[j];
                                arr[j] = tmp;
                            end
                        end
                    end
                end
                for (i = 0; i < 8; i = i + 1) res[4 * i +: 4] = arr[i];
            end
            default: res = 0;
        endcase
    end
endmodule
```

这里就体现出 Verilog 的方便性了：你只需要某种程度上当作 C 写，最终综合成组合逻辑的事情交给综合器解决。
