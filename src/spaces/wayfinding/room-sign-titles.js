// CAD often names a function in two characters. Door plaques name the room,
// while source labels and equipment labels retain their original wording.
const roomTitles = {
  开水: '开水间', 晾衣: '晾衣间', 处置: '处置间', 倒便: '倒便间', 被服: '被服间',
  暂存: '暂存间', 水处理: '水处理间', 清洗: '清洗间', 采样: '采样间',
  洗消: '洗消间', 病员准备: '病员准备间', 缓冲: '缓冲间',
  抢救: '抢救室', 隔离: '隔离室', 成人隔离: '成人隔离室', 儿童隔离: '儿童隔离室',
  设备存放: '设备存放间', '污洗/晾晒': '污洗间/晾晒间', 'EICU 准备': 'EICU准备间',
  挂号收费: '挂号收费处', 急诊值班: '急诊值班室', 急诊示教会议: '急诊示教会议室',
  检验科值班: '检验科值班室', 检验科办公: '检验科办公室',
};

export const roomSignTitle = title => roomTitles[title] ?? title;
