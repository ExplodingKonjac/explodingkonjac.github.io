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

:::include[figures/p3-ifu-implementation.md]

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

:::include[figures/p3-dm-implementation.md]

:::

### DEC

DEC 只需要用 splitter 拆线就行了。输入信号只有 `instr[31:0]`，输出就是根据 MIPS 的解码规则，拆分出来 `opcode[5:0]`, `rs[4:0]`, `rt[4:0]`, `rd[4:0]`, `shamt[4:0]`, `funct[5:0]`, `imm[15:0]`，以及跳转目标 `jmm[25:0]`。

:::figure[DEC 模块实现]{#p3-dec-implementation}

:::include[figures/p3-dec-implementation.md]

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

:::include[figures/p3-grf-implementation.md]

:::

### ALU

接下来是 ALU。ALU 本身逻辑很简单，但是在此之前，我们讲解一下如何方便地处理“某个输入选择多种可能的输出”这种东西。

当然，这种东西一般使用 MUX 实现，但是 MUX 的每个端口都对应不同的信号，这会导致你无法在 Logisim 中使用相同 label 的 tunnel 连接它们。要么你就得起十几个不同名字的 tunnel，要么你就得老老实实拉大电线——而这二者都不是我们希望的。

于是，我们需要隆重介绍三态（Tri-state）电路：一根电线除了高电平、低电平之外，还有一类状态就是“未驱动”，即没有任何外部电压去将其点位固定到高或者低。一根电线可以连接多个输入源，只要这些输入源中最多只有一个是被驱动的，这根电线就不会产生任何冲突错误。

我们可以使用 Logisim 中的 controlled buffer 来实现“开关”的功能：当 control 输入为高电平时，输出原样传递输入电平；否则，输出是未驱动状态。controlled buffer 的底层实现实际上是两个 MOS 管并联。

:::figure[Controlled buffer]{#p3-controlled-buffer}

:::include[figures/p3-controlled-buffer.md]

:::

此外，我们还可以使用下拉（上拉）电阻，来设置电线未驱动时的“默认值”。

知道三态电路之后，我们就可以将所有待选择的信号都连到同一个线上，然后对于每个信号，用一个 controlled buffer 控制其是否有效即可。比如，下面是一个参考的 ALU 实现：

:::figure[ALU 模块实现]{#p3-alu-implementation}

:::include[figures/p3-alu-implementation.md]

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

:::include[figures/p3-green-box.md]

:::

加指令的时候，我们只需要先复制一遍模板，修改 `opcode` 和 `funct` 的判断，然后在框里面填上组合逻辑，输出直接连到对应的 tunnel，然后前面用一个以激活信号作为控制电平的 controlled buffer 即可。

接下来是 P3 课下要求完成的指令的实现：

:::figure[ADD 指令实现]{#p3-ctrl-add}

:::include[figures/p3-ctrl-add.md]

:::

:::figure[SUB 指令实现]{#p3-ctrl-sub}

:::include[figures/p3-ctrl-sub.md]

:::

:::figure[ORI 指令实现]{#p3-ctrl-ori}

:::include[figures/p3-ctrl-ori.md]

:::

:::figure[LUI 指令实现]{#p3-ctrl-lui}

:::include[figures/p3-ctrl-lui.md]

:::

:::figure[LW 指令实现]{#p3-ctrl-lw}

:::include[figures/p3-ctrl-lw.md]

:::

:::figure[SW 指令实现]{#p3-ctrl-sw}

:::include[figures/p3-ctrl-sw.md]

:::

:::figure[BEQ 指令实现]{#p3-ctrl-beq}

:::include[figures/p3-ctrl-beq.md]

:::

后续课上加指令也是完全一样的套路，直接题目说要加什么就直接加什么即可。

### 顶层连接

现在，让我们把之前的内容结合起来！

:::figure[MIPS 单周期 CPU 顶层连接]{#p3-toplevel}

:::include[figures/p3-toplevel.md]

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
> 将 `GPR[rt]` 按照 $4$ 位切成 $8$ 段，形成一个长度为 $8$ 的序列。若 `rs` 中包含奇数个 $1$，将序列小到大排序；否则，将序列从大到小排序。然后将排序后的序列重新拼接成字，写入 `GPR[rd]`。

这是一个算术运算类型的指令，我们只需要在 ALU 中增加一个运算即可。假设 `alu_a` 传 `rs`（注意不是 `GPR[rs]`），`alu_b` 传 `GRF[rt]`，我们只需要做一个选择排序即可：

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

## P5

### 概览

现在我们开始从单周期转向五级流水线 CPU。单周期 CPU 虽然直观，但是时钟周期长度被很严重地限制了，在一个时钟周期内，需要完成取指令、解码、控制信号生成、寄存器堆和 DM 写入的所有操作，延迟很大。

为了提高 CPU 的吞吐量，我们将指令的执行分为若干个阶段，一个周期只执行一个阶段，指令一条条顺次地“流水”过各个阶段。使用流水线后，CPU 时钟周期的要求从不小于完整延迟降低到了不小于最长的阶段的延迟，CPU 的最高允许频率大幅增加了，指令吞吐量也相应增加。

BUAA 计组实现的是五级流水线，分为下面的阶段，即**流水级**：

- IF：维护 $\mathrm{PC}$ 寄存器，实现取指令；
- ID：解码指令机器码，读取寄存器堆，处理分支跳转，处理阻塞；
- EX：进行 ALU 运算；
- MEM：进行 DM 的读取和写入操作；
- WB：将寄存器值写回寄存器堆；

| 指令 \ 周期 |  1  |  2  |  3  |  4  |  5  |  6  |  7  |  8  |  9  |
| :---------- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `add`       | IF  | ID  | EX  | MEM | WB  |     |     |     |     |
| `sub`       |     | IF  | ID  | EX  | MEM | WB  |     |     |     |
| `ori`       |     |     | IF  | ID  | EX  | MEM | WB  |     |     |
| `lw`        |     |     |     | IF  | ID  | EX  | MEM | WB  |     |
| `sw`        |     |     |     |     | IF  | ID  | EX  | MEM | WB  |

流水级之间使用**流水寄存器**来前递信息：前一个流水级在时钟上升沿将结果写入流水寄存器，后一个流水级在下一个周期的组合逻辑中读取这些信息。那么每一个流水寄存器需要前递什么信息呢？

- IF/ID：需要前递 `pc` 和读取出的指令机器码 `instr`；
- ID/EX：需要前递 `pc`, `instr`，解码出来的指令类型 `instr_id`，以及读取出来的寄存器的值 `rs_data`, `rt_data`；
- EX/MEM：需要继续前递 `pc`, `instr`, `instr_id`, `rs_data`, `rt_data`。此外还要加上 EX 新算出来的内容，包括 ALU 运算结果 `alu_res`，得到的寄存器堆写入信号 `reg_addr`, `reg_wd`；
- MEM/WB：只需要前递 `pc` 和寄存器堆写入信号 `reg_addr`, `reg_wd` 即可。

此外，还会存在一些回传的信号。假设 $\mathrm{PC}$ 寄存器在 IF 内维护，寄存器堆在 ID 内维护：

- ID 级处理分支跳转，因此需要向 IF 级传入 `pc_we`, `pc_wd` 信号；
- WB 级需要写回寄存器堆，因此需要向 ID 级传入 `reg_addr`, `reg_wd` 信号。

这里我们有一些设计小巧思值得注意一下：

- 指令流水的时候，我们只流水 `instr_id` 和完整指令码 `instr`，至于指令码中的具体字段，我们在每个流水级中分别拆出来。这是因为拆线本身可以认为是没有额外延迟的，然后指令类型解码是一个组合逻辑，仍然具有较大延迟。因此我们选择把指令类型在 ID 中解码后，后面的直接流水下去，而几乎没有代价的拆字段就分散在每个流水级中，这样可以大幅减少流水寄存器的数量。
- 我们没有设计单独的寄存器写使能信号 `reg_we`。这是因为根据 MIPS 的设计，对 $0$ 号寄存器的写入是无效的。我们完全可以用 `reg_addr = 0` 来表达不写入的语义。这种写法在处理上更加统一，减少无效信息，也更方便后续的转发实现。

整体示意图如下：

:::figure[五级流水线概览]{#p5-pipeline-overview}

:::include[figures/p5-pipeline-overview.md]

:::

### 转发与阻塞

首先考虑转发。CO 实验的要求是*尽力转发*，也就是说，任何寄存器写入值一旦被产出，就要把它往前面所有需要的流水级转发。

会产出写入信号的流水级有且仅有 EX 和 MEM，因此我们需要从 EX/MEM 和 MEM/WB 流水寄存器引出几条数据通路前递到 ID、EX、MEM 级。为了方便处理转发，我们可以定义下面的宏：

```verilog
`define FORWARD(r, r_data_raw, r_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2) \
    wire [31:0] r_data = (fwd_addr1 == r && fwd_addr1 != 0) ? fwd_data1 : \
                         (fwd_addr2 == r && fwd_addr2 != 0) ? fwd_data2 : r_data_raw;
```

这里 `r` 代表要处理的寄存器编号，`r_data_raw` 表示当前读出来的 `r` 的值，`r_data` 表示处理转发之后真实值要放到哪个变量，`fwd_addrN`, `fwd_dataN` 表示后面流水级传递过来的信号，其中 1 比 2 优先级更高（更靠后的指令会覆盖更靠前的指令）。

这个宏的使用类似于：

```verilog
`FORWARD(rs, rs_data_raw, rs_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
`FORWARD(rt, rt_data_raw, rt_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
```

接下来考虑阻塞的控制。流水线中处理数据冒险的方法一般是使用 **AT 法**。对于某个寄存器 $r$，它具有两个值：

- $T_{\mathrm{new}}(r)$：还有多少个周期后，寄存器 $r$ 要写入的值被产出；
- $T_{\mathrm{use}}(r)$：还有多少个周期后，寄存器 $r$ 的值要被使用。

如果 $T_{\mathrm{use}} \ge T_{\mathrm{new}}$，那么我们的充分转发设计会保证指令流水到相应阶段的时候一定能够获取到最新的值。反之，这个指令就必须阻塞。

传统的写法一般需要列出一对 $T_{\mathrm{use}}$ 和 $T_{\mathrm{new}}$ 表，然后手动分类讨论。为了解耦合，我们可以直接在 ID 中维护一整套 $T_{\mathrm{new}}$ 计数器：

```verilog
reg [1:0] tnew[0:31];
reg [1:0] tnew_nxt[0:31];
```

其中，`tnew` 表示每个寄存器当前的 $T_{\mathrm{new}}$ 值，`tnew_nxt` 表示下一个周期 `tnew` 需要更新成什么值，默认值设置为 $\max\{0, T_{\mathrm{new}} - 1\}$。这里虽然 `tnew_nxt` 声明为 `reg`，但实际上它的值只由组合逻辑判断，不会产生额外锁存器。同时，`tnew` 的每个计数器只需要 $2$ 位，而且操作都是很简单的 $-1$ 和覆盖，估算一下可以发现延迟远远低于 ALU 中的 $32$ 位运算，因此即使考虑综合，这个计数器阵列也不会成为时钟周期的瓶颈。

我们再定义一个组合逻辑变量

```verilog
reg stall;
```

表示本周期是否需要阻塞，初始值设置为 $0$。再定义另外两个辅助宏：

```verilog
`define REQUIRES_REG(r, k) stall = stall | (r != 0 && tnew[r] > k)
`define MODIFIES_REG(r, k) tnew_nxt[r] = k
```

然后，我们就可以用声明式的方式使用这两个宏了：`REQUIRES_REG(r, k)` 表示当前这个指令需要在 `k` 个周期后使用寄存器 `r`；而 `MODIFIES_REG(r, k)` 表示当前这个指令会修改寄存器 `r`，且在 `k` 个周期后写入值才会产出。

我们处理阻塞的机制其实有点像一个自旋锁，因此我也比较喜欢把这里的阻塞处理直接称为加（读 / 写）锁。

至此，我们完成了转发与阻塞的解耦和抽象。不同的指令实现没有本质的区别，底层的设计都可以完美适配。加指令的过程中，不需要修改底层通路，只需要把接口填好即可。包括曾经毁灭了 BUAA 学子爱情的著名的 `jal` 转发在这里也不是什么需要额外考虑的事情。

下面我们先给出整体框架的 Verilog 代码实现。

### 通用宏定义

首先将前面介绍的解码、转发与常用宏定义整理进 `defines.vh`，这里先只保留框架所需的宏和 `NOP` 指令编号，后续每加一条指令再往里补充：

```verilog
`ifndef _DEFINES_VH_
`define _DEFINES_VH_

`define ALU_ADD  4'h0
`define ALU_SUB  4'h1
`define ALU_OR   4'h2
`define ALU_AND  4'h3
`define ALU_SLT  4'h4
`define ALU_SLTU 4'h5

`define INSTR_NOP 8'h00
// add new instruction IDs here

`define INSTR_DECODE(INSTR) \
    wire [5:0] opcode = INSTR[31:26]; \
    wire [4:0] rs = INSTR[25:21]; \
    wire [4:0] rt = INSTR[20:16]; \
    wire [4:0] rd = INSTR[15:11]; \
    wire [4:0] shamt = INSTR[10:6]; \
    wire [5:0] funct = INSTR[5:0]; \
    wire [15:0] imm = INSTR[15:0]; \
    wire [25:0] jmm = INSTR[25:0]; \
    wire [31:0] imm_sign_ext = {{16{imm[15]}}, imm}; \
    wire [31:0] imm_zero_ext = {{16{1'b0}}, imm};

`define FORWARD(r, r_data_raw, r_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2) \
    wire [31:0] r_data = (fwd_addr1 == r && fwd_addr1 != 0) ? fwd_data1 : \
                         (fwd_addr2 == r && fwd_addr2 != 0) ? fwd_data2 : r_data_raw;

`endif
```

### IF 级实现

IF 级内部包含 `IFU` 以及 `IF/ID` 流水寄存器。当 `stall` 有效时，保持 `pc` 和 `IF/ID` 寄存器不变：

```verilog
module IFU(
    input clk,
    input reset,
    input en,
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
        end else if (en) begin
            if (we) begin
                pc <= wd;
            end else begin
                pc <= pc + 32'h00000004;
            end
        end
    end
endmodule
```

```verilog
`include "defines.vh"

module A_IF(
    input clk,
    input reset,
    input pc_we,
    input [31:0] pc_wd,
    input stall,

    output reg [31:0] instr_out,
    output reg [31:0] pc_out
    );

    wire [31:0] pc;
    wire [31:0] instr;

    IFU ifu(
        .clk(clk),
        .reset(reset),
        .en(!stall),
        .we(pc_we),
        .wd(pc_wd),
        .pc(pc),
        .instr(instr)
    );

    always @(posedge clk) begin
        if (reset) begin
            instr_out <= 0;
            pc_out <= 0;
        end else if (!stall) begin
            instr_out <= instr;
            pc_out <= pc;
        end
    end
endmodule
```

### ID 级实现

ID 级包含 `GRF`、指令译码、转发、分支跳转与基于 `tnew` 的阻塞控制，以及 `ID/EX` 流水寄存器。由于我们在 ID 级外层通过 `FORWARD` 已经处理了来自 `EX/MEM` 和 `MEM/WB` 的转发，这里的 `GRF` 不需要内部转发：

```verilog
module GRF(
    input clk,
    input reset,
    input [31:0] pc,
    input [4:0] rs,
    input [4:0] rt,
    input [4:0] rd,
    input [31:0] wd,
    output [31:0] rs_data,
    output [31:0] rt_data
    );

    reg [31:0] gpr[0:31];
    integer i;

    assign rs_data = gpr[rs];
    assign rt_data = gpr[rt];

    always @(posedge clk) begin
        if (reset) begin
            for (i = 0; i < 32; i = i + 1) gpr[i] <= 0;
        end else if (rd != 0) begin
            gpr[rd] <= wd;
            $display("@%h: $%d <= %h", pc, rd, wd);
        end
    end
endmodule
```

当 `stall` 为高电平时，`ID/EX` 流水寄存器需要插入一个空泡，并且 `tnew` 仅做自减：

```verilog
`include "defines.vh"

module B_ID(
    input clk,
    input reset,
    input [31:0] instr,
    input [31:0] pc,

    input [4:0] fwd_addr1,
    input [31:0] fwd_data1,
    input [4:0] fwd_addr2,
    input [31:0] fwd_data2,

    input [31:0] wb_pc,
    input [4:0] wb_addr,
    input [31:0] wb_wd,

    output reg stall,
    output reg [31:0] instr_out,
    output reg [7:0] instr_id_out,
    output reg [31:0] pc_out,
    output reg [31:0] rs_data_out,
    output reg [31:0] rt_data_out,
    output reg pc_we,
    output reg [31:0] pc_wd
    );

    `INSTR_DECODE(instr)
    wire [31:0] rs_data_raw;
    wire [31:0] rt_data_raw;
    `FORWARD(rs, rs_data_raw, rs_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
    `FORWARD(rt, rt_data_raw, rt_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
    wire [31:0] pc4 = pc + 4;

    reg [1:0] tnew[0:31];
    reg [1:0] tnew_nxt[0:31];
    reg [7:0] instr_id;

    integer i, j;

    GRF grf(
        .clk(clk),
        .reset(reset),
        .pc(wb_pc),
        .rs(rs),
        .rt(rt),
        .rd(wb_addr),
        .wd(wb_wd),
        .rs_data(rs_data_raw),
        .rt_data(rt_data_raw)
    );

    always @(*) begin
        instr_id = `INSTR_NOP;
        case (opcode)
            // add new instruction decode rule here
        endcase
    end

`define REQUIRES_REG(r, k) stall = stall | (r != 0 && tnew[r] > k)
`define MODIFIES_REG(r, k) tnew_nxt[r] = k
`define DEC_CNT(c) ((c) == 0 ? 0 : (c) - 1)

    always @(*) begin
        pc_we = 0;
        pc_wd = 0;
        stall = 0;
        for (i = 0; i < 32; i = i + 1) tnew_nxt[i] = `DEC_CNT(tnew[i]);
        case (instr_id)
            // add new instruction logic here
            //   remember to `REQUIRES_REG
            //   remember to `MODIFIES_REG
        endcase
    end

    always @(posedge clk) begin
        if (reset) begin
            instr_out <= 0;
            instr_id_out <= `INSTR_NOP;
            pc_out <= 0;
            rs_data_out <= 0;
            rt_data_out <= 0;
            for (j = 0; j < 32; j = j + 1) tnew[j] <= 0;
        end else if (stall) begin
            instr_out <= 0;
            instr_id_out <= `INSTR_NOP;
            pc_out <= pc;
            rs_data_out <= 0;
            rt_data_out <= 0;
            for (j = 0; j < 32; j = j + 1) tnew[j] <= `DEC_CNT(tnew[j]);
        end else begin
            instr_out <= instr;
            instr_id_out <= instr_id;
            pc_out <= pc;
            rs_data_out <= rs_data;
            rt_data_out <= rt_data;
            for (j = 0; j < 32; j = j + 1) tnew[j] <= tnew_nxt[j];
        end
    end
endmodule
```

### EX 级实现

EX 级内部包含 `ALU`、组合控制逻辑以及 `EX/MEM` 流水寄存器：

```verilog
`include "defines.vh"

module ALU(
    input [3:0] op,
    input [31:0] a,
    input [31:0] b,
    output reg [31:0] res
    );

    always @(*) begin
        res = 0;
        case (op)
            `ALU_ADD: res = a + b;
            `ALU_SUB: res = a - b;
            `ALU_OR: res = a | b;
            `ALU_AND: res = a & b;
            `ALU_SLT: res = ($signed(a) < $signed(b)) ? 1 : 0;
            `ALU_SLTU: res = (a < b) ? 1 : 0;
        endcase
    end
endmodule
```

```verilog
`include "defines.vh"

module C_EX(
    input clk,
    input reset,
    input [31:0] instr,
    input [7:0] instr_id,
    input [31:0] pc,
    input [31:0] rs_data_in,
    input [31:0] rt_data_in,

    input [4:0] fwd_addr1,
    input [31:0] fwd_data1,
    input [4:0] fwd_addr2,
    input [31:0] fwd_data2,

    output reg [31:0] instr_out,
    output reg [7:0] instr_id_out,
    output reg [31:0] pc_out,
    output reg [4:0] reg_addr_out,
    output reg [31:0] reg_wd_out,
    output reg [31:0] rs_data_out,
    output reg [31:0] rt_data_out,
    output reg [31:0] alu_res_out
    );

    `INSTR_DECODE(instr)
    `FORWARD(rs, rs_data_in, rs_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
    `FORWARD(rt, rt_data_in, rt_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
    wire [31:0] alu_res;

    reg [3:0] alu_op;
    reg [31:0] alu_a, alu_b;
    reg [4:0] reg_addr;
    reg [31:0] reg_wd;

    ALU alu(
        .op(alu_op),
        .a(alu_a),
        .b(alu_b),
        .res(alu_res)
    );

    always @(*) begin
        alu_op = 0;
        alu_a = 0;
        alu_b = 0;
        reg_addr = 0;
        reg_wd = 0;
        case (instr_id)
            // add new instruction logic here
        endcase
    end

    always @(posedge clk) begin
        if (reset) begin
            instr_out <= 0;
            instr_id_out <= `INSTR_NOP;
            pc_out <= 0;
            reg_addr_out <= 0;
            reg_wd_out <= 0;
            rs_data_out <= 0;
            rt_data_out <= 0;
            alu_res_out <= 0;
        end else begin
            instr_out <= instr;
            instr_id_out <= instr_id;
            pc_out <= pc;
            reg_addr_out <= reg_addr;
            reg_wd_out <= reg_wd;
            rs_data_out <= rs_data;
            rt_data_out <= rt_data;
            alu_res_out <= alu_res;
        end
    end
endmodule
```

### MEM 级实现

MEM 级内部实例化数据存储器 `DM`，根据需要更新 `reg_addr`、`reg_wd`，并通过 `MEM/WB` 流水寄存器将 `pc`、`reg_addr`、`reg_wd` 传递到 WB 级：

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

```verilog
`include "defines.vh"

module D_MEM(
    input clk,
    input reset,
    input [31:0] instr,
    input [7:0] instr_id,
    input [31:0] pc,
    input [4:0] reg_addr_in,
    input [31:0] reg_wd_in,
    input [31:0] rs_data_in,
    input [31:0] rt_data_in,
    input [31:0] alu_res_in,

    input [4:0] fwd_addr1,
    input [31:0] fwd_data1,
    input [4:0] fwd_addr2,
    input [31:0] fwd_data2,

    output reg [31:0] pc_out,
    output reg [4:0]  reg_addr_out,
    output reg [31:0] reg_wd_out
    );

    `INSTR_DECODE(instr)
    `FORWARD(rs, rs_data_in, rs_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)
    `FORWARD(rt, rt_data_in, rt_data, fwd_addr1, fwd_data1, fwd_addr2, fwd_data2)

    reg mem_we;
    reg [31:0] mem_addr;
    reg [31:0] mem_wd;
    wire [31:0] mem_data;

    reg [4:0] reg_addr;
    reg [31:0] reg_wd;

    DM dm(
        .clk(clk),
        .reset(reset),
        .pc(pc),
        .we(mem_we),
        .addr(mem_addr),
        .wd(mem_wd),
        .data(mem_data)
    );

    always @(*) begin
        mem_we = 0;
        mem_addr = 0;
        mem_wd = 0;
        reg_addr = reg_addr_in;
        reg_wd = reg_wd_in;
        case (instr_id)
            // add new instruction logic here
        endcase
    end

    always @(posedge clk) begin
        if (reset) begin
            pc_out <= 0;
            reg_addr_out <= 0;
            reg_wd_out <= 0;
        end else begin
            pc_out <= pc;
            reg_addr_out <= reg_addr;
            reg_wd_out <= reg_wd;
        end
    end
endmodule
```

### 顶层连接

最后在 `mips` 模块中直接实例化四个流水级并连接各组转发与写回通路即可：

```verilog
module mips(
    input clk,
    input reset
    );

    wire [31:0] if_instr;
    wire [31:0] if_pc;

    wire id_stall;
    wire [31:0] id_instr;
    wire [7:0]  id_instr_id;
    wire [31:0] id_pc;
    wire [31:0] id_rs_data;
    wire [31:0] id_rt_data;
    wire id_pc_we;
    wire [31:0] id_pc_wd;

    wire [31:0] ex_instr;
    wire [7:0]  ex_instr_id;
    wire [31:0] ex_pc;
    wire [4:0]  ex_reg_addr;
    wire [31:0] ex_reg_wd;
    wire [31:0] ex_rs_data;
    wire [31:0] ex_rt_data;
    wire [31:0] ex_alu_res;

    wire [31:0] mem_pc;
    wire [4:0]  mem_reg_addr;
    wire [31:0] mem_reg_wd;

    A_IF a_if(
        .clk(clk),
        .reset(reset),
        .pc_we(id_pc_we),
        .pc_wd(id_pc_wd),
        .stall(id_stall),
        .instr_out(if_instr),
        .pc_out(if_pc)
    );

    B_ID b_id(
        .clk(clk),
        .reset(reset),
        .instr(if_instr),
        .pc(if_pc),
        .fwd_addr1(ex_reg_addr),
        .fwd_data1(ex_reg_wd),
        .fwd_addr2(mem_reg_addr),
        .fwd_data2(mem_reg_wd),
        .wb_pc(mem_pc),
        .wb_addr(mem_reg_addr),
        .wb_wd(mem_reg_wd),
        .stall(id_stall),
        .instr_out(id_instr),
        .instr_id_out(id_instr_id),
        .pc_out(id_pc),
        .rs_data_out(id_rs_data),
        .rt_data_out(id_rt_data),
        .pc_we(id_pc_we),
        .pc_wd(id_pc_wd)
    );

    C_EX c_ex(
        .clk(clk),
        .reset(reset),
        .instr(id_instr),
        .instr_id(id_instr_id),
        .pc(id_pc),
        .rs_data_in(id_rs_data),
        .rt_data_in(id_rt_data),
        .fwd_addr1(ex_reg_addr),
        .fwd_data1(ex_reg_wd),
        .fwd_addr2(mem_reg_addr),
        .fwd_data2(mem_reg_wd),
        .instr_out(ex_instr),
        .instr_id_out(ex_instr_id),
        .pc_out(ex_pc),
        .reg_addr_out(ex_reg_addr),
        .reg_wd_out(ex_reg_wd),
        .rs_data_out(ex_rs_data),
        .rt_data_out(ex_rt_data),
        .alu_res_out(ex_alu_res)
    );

    D_MEM d_mem(
        .clk(clk),
        .reset(reset),
        .instr(ex_instr),
        .instr_id(ex_instr_id),
        .pc(ex_pc),
        .reg_addr_in(ex_reg_addr),
        .reg_wd_in(ex_reg_wd),
        .rs_data_in(ex_rs_data),
        .rt_data_in(ex_rt_data),
        .alu_res_in(ex_alu_res),
        .fwd_addr1(mem_reg_addr),
        .fwd_data1(mem_reg_wd),
        .fwd_addr2(5'b0),
        .fwd_data2(32'b0),
        .pc_out(mem_pc),
        .reg_addr_out(mem_reg_addr),
        .reg_wd_out(mem_reg_wd)
    );
endmodule
```

### 加指令

P5 要求添加的指令为 `add`, `sub`, `ori`, `lw`, `sw`, `beq`, `lui`, `jal`, `jr`, `nop`。

首先，在 `defines.vh` 中添加指令类型对应的编码：

```verilog
`define INSTR_NOP 8'h00
`define INSTR_ADD 8'h01
`define INSTR_SUB 8'h02
`define INSTR_ORI 8'h03
`define INSTR_LW  8'h04
`define INSTR_SW  8'h05
`define INSTR_LUI 8'h06
`define INSTR_BEQ 8'h07
`define INSTR_JAL 8'h08
`define INSTR_JR  8'h09
```

然后在 ID 模块中，先添加指令类型解码的逻辑，这里使用两个 `case` 嵌套：

```verilog
case (opcode)
    6'b000000: begin
        case (funct)
            6'b000000: instr_id = `INSTR_NOP;
            6'b100000: instr_id = `INSTR_ADD;
            6'b100010: instr_id = `INSTR_SUB;
            6'b001000: instr_id = `INSTR_JR;
        endcase
    end
    6'b001101: instr_id = `INSTR_ORI;
    6'b100011: instr_id = `INSTR_LW;
    6'b101011: instr_id = `INSTR_SW;
    6'b001111: instr_id = `INSTR_LUI;
    6'b000100: instr_id = `INSTR_BEQ;
    6'b000011: instr_id = `INSTR_JAL;
endcase
```

接下来处理锁。对于一般的算术逻辑，使用延迟和结果产出延迟都是 $+1$；对于跳转，因为使用了分支提前 + 延迟槽的设计，使用延迟是 $0$；对于 `lw`，产出延迟是 $+2$；对于 `sw`，使用延迟是 `+2`。依次使用 `REQUIRES_REG`, `MODIFIES_REG` 进行声明即可：

```verilog
case (instr_id)
    `INSTR_ADD: begin
        `REQUIRES_REG(rs, 1);
        `REQUIRES_REG(rt, 1);
        `MODIFIES_REG(rd, 1);
    end
    `INSTR_SUB: begin
        `REQUIRES_REG(rs, 1);
        `REQUIRES_REG(rt, 1);
        `MODIFIES_REG(rd, 1);
    end
    `INSTR_ORI: begin
        `REQUIRES_REG(rs, 1);
        `MODIFIES_REG(rt, 1);
    end
    `INSTR_LW: begin
        `REQUIRES_REG(rs, 1);
        `MODIFIES_REG(rt, 2);
    end
    `INSTR_SW: begin
        `REQUIRES_REG(rs, 1);
        `REQUIRES_REG(rt, 2);
    end
    `INSTR_LUI: begin
        `MODIFIES_REG(rt, 1);
    end
    `INSTR_BEQ: begin
        `REQUIRES_REG(rs, 0);
        `REQUIRES_REG(rt, 0);
        pc_we = (rs_data == rt_data);
        pc_wd = pc4 + (imm_sign_ext << 2);
    end
    `INSTR_JAL: begin
        `MODIFIES_REG(31, 1);
        pc_we = 1;
        pc_wd = {pc4[31:28], jmm, 2'b00};
    end
    `INSTR_JR: begin
        `REQUIRES_REG(rs, 0);
        pc_we = 1;
        pc_wd = rs_data;
    end
endcase
```

然后进入 EX 级。只需要根据不同的指令，对应地填写上 `alu_a`, `alu_b`, `reg_addr`, `reg_wd` 这些控制信号的组合逻辑即可：

```verilog
case (instr_id)
    `INSTR_ADD: begin
        alu_op = `ALU_ADD;
        alu_a = rs_data;
        alu_b = rt_data;
        reg_addr = rd;
        reg_wd = alu_res;
    end
    `INSTR_SUB: begin
        alu_op = `ALU_SUB;
        alu_a = rs_data;
        alu_b = rt_data;
        reg_addr = rd;
        reg_wd = alu_res;
    end
    `INSTR_ORI: begin
        alu_op = `ALU_OR;
        alu_a = rs_data;
        alu_b = imm_zero_ext;
        reg_addr = rt;
        reg_wd = alu_res;
    end
    `INSTR_LW, `INSTR_SW: begin
        alu_op = `ALU_ADD;
        alu_a = rs_data;
        alu_b = imm_sign_ext;
    end
    `INSTR_LUI: begin
        reg_addr = rt;
        reg_wd = {imm, {16{1'b0}}};
    end
    `INSTR_JAL: begin
        reg_addr = 31;
        reg_wd = pc + 8;
    end
endcase
```

最后是 MEM 级，和 EX 级没有什么区别，也是根据指令语义，填上要读取的地址，再用读取出来的数据填上寄存器写回控制信号即可：

```verilog
case (instr_id)
    `INSTR_LW: begin
        mem_addr = alu_res_in;
        reg_addr = rt;
        reg_wd = mem_data;
    end
    `INSTR_SW: begin
        mem_we = 1;
        mem_addr = alu_res_in;
        mem_wd = rt_data;
    end
endcase
```

### 加指令 Extra

接下来我们看一下 2025 P5 T3 原题：

> `lwdx`（I 型）
>
> 指令规格为 `opcode[5:0] || base[4:0] || idx[4:0] || offset[15:0]`。伪代码如下：
>
> ```
> vaddr <- GPR[base] + signed_ext(offset)
> paddr <- vaddr[31:2] || 00
> memword <- Mem[paddr]
> target <- (((vaddr[6:2] ^ memword[4:0]) & 0x1E) + idx) mod 32
> GPR[target] <- memword
> ```

虽然很复杂，但是我们可以逐步拆解：

- IF 级，不需要更改；
- ID 级，没有跳转，只需要加读写锁即可。这里由于寄存器写入未知，我们可以直接给 $0 \sim 31$ 全部加上写入锁；
- EX 级，计算 `vaddr`；
- MEM 级，读出 `memword`，计算 `target`。

然后只需要逐个实现各个流水级的功能即可。首先在 `defines.vh` 中补充指令编码：

```verilog
`define INSTR_LWDX 8'h0a
```

然后在 `B_ID` 中补充译码与读写锁声明：

```verilog
// 指令译码
6'bxxxxxx: instr_id = `INSTR_LWDX;

// 冒险控制
`INSTR_LWDX: begin
    `REQUIRES_REG(rs, 1);
    for (i = 0; i < 32; i = i + 1) `MODIFIES_REG(i, 2);
end
```

接着在 `C_EX` 中计算 `vaddr`：

```verilog
`INSTR_LWDX: begin
    alu_op = `ALU_ADD;
    alu_a = rs_data;
    alu_b = imm_sign_ext;
end
```

最后在 `D_MEM` 中完成字对齐访存、计算 `target`（$5$ 位截断即自动实现 $\bmod\ 32$）并更新写回信号：

```verilog
`INSTR_LWDX: begin
    mem_addr = {alu_res_in[31:2], 2'b00};
    reg_addr = ((alu_res_in[6:2] ^ mem_data[4:0]) & 5'h1e) + rt;
    reg_wd = mem_data;
end
```

然后，如果你在场上这样提交一份代码，你会获得一个测试点 TLE 的结果。

如何加速呢？答案是需要减少阻塞。仔细观察，`0x1E` 其实就是 `0b11110`，分析发现，最后 `target` 的奇偶性一定是和 `idx` 相同的。因此在 ID 级只需要给同奇偶性位置加写入锁。

```verilog
`INSTR_LWDX: begin
    `REQUIRES_REG(rs, 1);
    for (i = rt & 1; i < 32; i = i + 2) `MODIFIES_REG(i, 2);
end
```

至此，恭喜你通关 P5。
