export const curatedTagGroups = {
  器物与遗存: {
    color: '#2563eb',
    labels: {
      青铜器: '辨认鼎、簋等器物的形制，结合铸造痕迹和铭文理解其用途。',
      贾湖骨笛: '河南舞阳贾湖遗址出土的骨质吹管乐器，可从骨材、音孔和修补痕迹观察。',
      良渚玉琮: '良渚文化的礼仪用玉，可沿器身折角辨认人面纹。',
      长信宫灯: '满城窦绾墓出土的鎏金铜灯，灯罩可转动，右袖与中空像身相通。',
      佛教造像: '以北魏铜鎏金释迦佛造像为例，观察佛像、供养人和座上题记。',
      青花瓷: '以元代青花供瓶和明代压手杯为例，观察釉下蓝色纹饰与款识。',
      睡虎地秦简: '湖北云梦出土的秦代竹简，可对照《为吏之道》的原简与释文。',
      周口店: '北京房山的旧石器时代遗址群，保存了古人类化石和打制石器。',
      唐三彩: '以骆驼载乐俑为例，从彩釉、人物姿态与持握的乐器辨认随葬陶俑。'
    }
  },
  工艺与用途: {
    color: '#0f766e',
    labels: {
      器形辨识: '从口、腹、足及附属部件比较器物，识别鼎、簋、杯等形制。',
      度量衡: '从商鞅方升的容积及刻铭认识古代的标准量器。',
      古代桥梁: '从安济桥的石栏板与大小桥拱辨认围护、承重和泄水的部位。',
      宫廷礼仪: '结合金瓯永固杯的陈设和清宫岁首开笔仪式，了解器物的使用场合。',
      纹样辨识: '沿器面、转角或衣摆辨认牡丹、人面、龙纹等图案的位置与组织方式。',
      剔红: '从剔红牡丹纹圆盘的雕刻层次辨认堆叠漆层中的花瓣和叶片。',
      缂丝: '从金龙夹龙袍的色块与轮廓了解经线贯通、纬线分段织造的做法。',
      油画构图: '从《开国大典》的人物安排、城楼视角和广场空间阅读画面。',
      乐器测音: '根据贾湖骨笛的音孔与现代测音试验，理解研究者如何判断可奏音高。'
    }
  },
  历史与考证: {
    color: '#92400e',
    labels: {
      历史分期: '沿时间线梳理历史阶段及朝代之间更替、并立的关系。',
      年代判读: '利用年号、题记或收藏刻款，区分制作、供献与收藏的不同时间。',
      考古证据: '结合出土地点、地层与伴出遗物，判断一项推断有哪些实物支持。',
      器物铭文: '从青铜器内壁、器底或量器侧壁的刻铸文字追查器名、纪年及用途。',
      文字释读: '对照竹简上的字迹、整理者的释文和现代译文，辨认不同层次的记录。',
      开国大典: '1949年10月1日的开国大典，以及后来以这次典礼为题的油画创作。',
      政协会议: '1949年9月中国人民政治协商会议第一届全体会议对首都、国旗等事项的决定。'
    }
  }
} as const satisfies Record<string, { color: string; labels: Record<string, string> }>

export const starterFileTags: Readonly<Record<string, readonly string[]>> = {
  'china-history/01-timeline.docx': ['历史分期', '年代判读'],
  'china-history/02-prehistory.docx': ['贾湖骨笛', '良渚玉琮', '考古证据'],
  'china-history/03-early-dynasties.docx': ['青铜器', '器物铭文', '考古证据'],
  'china-history/04-qin-han.docx': ['度量衡', '长信宫灯', '器物铭文'],
  'china-history/05-northern-southern.docx': ['佛教造像', '年代判读'],
  'china-history/06-sui-tang.docx': ['古代桥梁', '唐三彩'],
  'china-history/07-song-yuan.docx': ['青花瓷', '年代判读'],
  'china-history/08-ming-qing.docx': ['青花瓷', '宫廷礼仪', '器形辨识'],
  'china-history/faq.xlsx': ['器形辨识', '年代判读', '考古证据'],
  'bronze/bronze-handbook.docx': ['青铜器', '器形辨识', '器物铭文'],
  'artifact-topics/bronze-measure-and-lamp.md': ['度量衡', '长信宫灯', '器物铭文'],
  'artifact-topics/carved-lacquer.md': ['剔红', '纹样辨识', '年代判读'],
  'artifact-topics/song-yuan-porcelain.md': ['青花瓷', '年代判读'],
  'artifact-topics/kesi-robe.md': ['缂丝', '纹样辨识'],
  'artifact-topics/jade-cong.md': ['良渚玉琮', '纹样辨识'],
  'artifact-topics/bamboo-slips.md': ['睡虎地秦简', '文字释读'],
  'artifact-topics/founding-painting.md': ['开国大典', '油画构图'],
  'artifact-topics/jiahu-bone-flute.md': ['贾湖骨笛', '乐器测音'],
  'china-history/zhoukoudian.md': ['周口店', '考古证据'],
  'china-history/founding-1949.md': ['开国大典', '政协会议']
}
