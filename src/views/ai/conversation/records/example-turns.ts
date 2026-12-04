import type { TurnDetailRecord } from '@/api/conversation-records'

const pack = `${import.meta.env.BASE_URL}knowledge-packs/artifact-topics/`
const bronzeLibrary = '青铜礼器与金属工艺知识库'
const bronzeDocument = '商鞅方升与长信宫灯.md'

export const exampleTurns: TurnDetailRecord[] = [
  {
    sessionId: 'example-gallery',
    id: 'lamp',
    number: 2,
    deviceNumber: 12,
    shared: false,
    memoryReferences: [
      {
        id: 'vessel',
        sessionId: 'example-gallery',
        number: 1,
        deviceNumber: 11,
        question: '商鞅方升上怎么会刻着两个时代的字？',
        answer: '侧壁记录战国时制定升量的事，器底后来又刻上了秦始皇二十六年的度量衡诏书。',
        available: true,
        usedAnswerAvailable: true
      }
    ],
    sessionStartedAt: '2026-09-10T10:24:00+08:00',
    askedAt: '2026-09-10T10:25:16+08:00',
    schoolName: '示例一校',
    deviceCode: 'DEMO-01',
    guideId: 'zhi-jin',
    guideName: '阿央',
    question: '长信宫灯的袖子有什么用？',
    answer: '举起的右袖给烟气留了一条通道，通向中空的人像内部。调整光线方向则靠灯盘前的两块罩片。',
    trace: {
      requestId: 'demo-lamp-02',
      inputMode: 'voice',
      language: '普通话',
      audio: { durationMs: 2730, format: 'WAV' },
      transcript: '长信宫灯的袖子有什么用',
      normalizedQuestion: '长信宫灯的右袖有什么作用？',
      retrievalQuery: '长信宫灯 右袖 烟气 罩片',
      retrievalMethod: '混合检索',
      topK: 2,
      contextRounds: 1,
      knowledgeBases: [bronzeLibrary],
      evidence: [
        {
          cited: true,
          knowledgeBase: bronzeLibrary,
          document: bronzeDocument,
          version: '1',
          documentId: 'bronze-measure-and-lamp',
          chunkId: 'lamp-sleeve',
          locator: '宫灯的右袖通到哪里 · 第 1 段',
          score: 0.94,
          excerpt:
            '铜灯外表鎏金，灯盘前方有两块可相对移动的弧形罩片，可调整光线射出的方向和范围。举起的右袖通向中空的人像内部，为烟气提供通路。',
          answerQuote: '举起的右袖给烟气留了一条通道，通向中空的人像内部。',
          url: pack + 'bronze-measure-and-lamp.md'
        },
        {
          cited: false,
          knowledgeBase: bronzeLibrary,
          document: bronzeDocument,
          version: '1',
          documentId: 'bronze-measure-and-lamp',
          chunkId: 'measure-inscription',
          locator: '同一件量器上的两次刻铭 · 第 1 段',
          score: 0.45,
          excerpt: '侧壁铭文记下秦孝公十八年（公元前344年）商鞅制定升量的事。',
          url: pack + 'bronze-measure-and-lamp.md'
        }
      ],
      steps: [
        {
          stage: '语音识别',
          provider: '示例语音服务',
          model: 'Paraformer',
          status: 'success',
          durationMs: 310,
          requestId: 'demo-asr-02'
        },
        {
          stage: '知识检索',
          model: 'BGE-M3',
          status: 'success',
          durationMs: 125,
          detail: '返回 2 个候选片段。'
        },
        {
          stage: '回答生成',
          provider: '示例推理服务',
          model: 'Qwen2.5-7B-Instruct',
          version: '示例部署 v2',
          temperature: 0.2,
          inputTokens: 615,
          outputTokens: 52,
          finishReason: 'stop',
          status: 'success',
          durationMs: 890,
          requestId: 'demo-gen-02'
        },
        {
          stage: '语音合成',
          provider: '示例语音服务',
          model: 'CosyVoice',
          status: 'success',
          durationMs: 225,
          requestId: 'demo-tts-02'
        }
      ],
      promptVersion: '展厅问答 v3',
      answerLanguage: '普通话',
      voice: '温暖自然',
      totalMs: 1550
    }
  },
  {
    sessionId: 'example-gallery',
    id: 'vessel',
    number: 1,
    deviceNumber: 11,
    shared: true,
    memoryReferences: [],
    sessionStartedAt: '2026-09-10T10:24:00+08:00',
    askedAt: '2026-09-10T10:24:08+08:00',
    schoolName: '示例一校',
    deviceCode: 'DEMO-01',
    guideId: 'li-bai',
    guideName: '李白',
    question: '商鞅方升上怎么会刻着两个时代的字？',
    answer: '侧壁记录战国时制定升量的事，器底后来又刻上了秦始皇二十六年的度量衡诏书。',
    trace: {
      requestId: 'demo-vessel-01',
      inputMode: 'text',
      knowledgeBases: [bronzeLibrary],
      evidence: [
        {
          knowledgeBase: bronzeLibrary,
          document: bronzeDocument,
          locator: '同一件量器上的两次刻铭 · 第 1 段',
          excerpt: '转到器底，那里刻着秦始皇二十六年的度量衡诏书。',
          cited: true,
          answerQuote: '器底后来又刻上了秦始皇二十六年的度量衡诏书。',
          url: pack + 'bronze-measure-and-lamp.md'
        }
      ],
      steps: [
        { stage: '知识检索', status: 'success', durationMs: 91 },
        { stage: '回答生成', model: 'Qwen2.5-7B-Instruct', status: 'success', durationMs: 730 }
      ]
    }
  },
  {
    sessionId: 'example-porcelain',
    id: 'dish',
    number: 1,
    sessionStartedAt: '2026-09-10T09:17:00+08:00',
    askedAt: '2026-09-10T09:17:42+08:00',
    schoolName: '示例二校',
    deviceCode: 'DEMO-02',
    guideId: 'li-qingzhao',
    guideName: '李清照',
    question: '汝窑圆洗底下的三个小点是什么？',
    answer: '这三点是烧制时支具留下的痕迹。把它翻过来，还可以看到一个后来刻上的“乙”字。',
    trace: {
      inputMode: 'text',
      knowledgeBases: ['宋元陶瓷知识库'],
      evidence: [
        {
          cited: true,
          knowledgeBase: '宋元陶瓷知识库',
          document: '一只汝窑圆洗与一对青花供瓶.md',
          locator: '正文 · 第 1 段',
          excerpt: '小小的三点支烧痕来自烧制时承托瓷器的支具，釉面仍覆盖了器底的大部分。',
          answerQuote: '这三点是烧制时支具留下的痕迹。',
          url: pack + 'song-yuan-porcelain.md'
        }
      ],
      steps: [
        { stage: '回答生成', model: 'Qwen2.5-7B-Instruct', status: 'success', durationMs: 682 }
      ]
    }
  }
]
