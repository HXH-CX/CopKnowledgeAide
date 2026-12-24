export interface Chapter {
  id: number;
  label: string;
  title: string;
  description: string;
}

export const CHAPTERS: Chapter[] = [
  { id: 1, label: '第一章', title: '计算机系统概论', description: '计算机系统组成、冯·诺依曼结构与主要性能指标' },
  { id: 2, label: '第二章', title: '运算方法和运算器', description: '机器码表示、补码运算、溢出判断与 IEEE 754 浮点数' },
  { id: 3, label: '第三章', title: '多层次的存储器', description: 'SRAM/DRAM、主存容量与地址计算、Cache 映射与刷新' },
  { id: 4, label: '第四章', title: '指令系统', description: '指令格式、寻址方式与有效地址计算' },
  { id: 5, label: '第五章', title: '中央处理器', description: 'CPU 组成、控制器、微程序与流水线' },
  { id: 6, label: '第六章', title: '总线', description: '总线分类与特性、总线带宽与通信方式' },
  { id: 7, label: '第七章', title: '外存与I/O设备', description: '显示器、磁盘存储器及 I/O 设备' },
  { id: 8, label: '第八章', title: '输入输出系统', description: '中断、DMA、通道与 I/O 控制方式' },
];

export function getChapterById(chapterId: number): Chapter | undefined {
  return CHAPTERS.find((c) => c.id === chapterId);
}
