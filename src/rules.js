const onoff = [[true, 'あり'], [false, 'なし']];
export const RULE_GROUPS = [
['対局', [
['length', '長さ', [['south', '半荘'], ['east', '東風']], 'south'],
['startPoints', '持ち点', [[25000, '25,000'], [30000, '30,000'], [35000, '35,000']], 25000],
['returnPoints', '返し点', [[25000, '25,000'], [30000, '30,000'], [35000, '35,000']], 30000],
['uma', '順位点（ウマ）', [['0-0', 'なし'], ['5-10', '5-10'], ['5-15', '5-15'], ['10-20', '10-20'], ['10-30', '10-30']], '10-30'],
['tie', '同点のとき', [['split', '順位点を分ける'], ['seat', '起家に近い方が上']], 'split'],
['tobi', 'トビ終了', [['none', 'なし'], ['minus', '0点未満'], ['zero', '0点以下']], 'none'],
['extension', '西入（東風は南入）', onoff, false],
['renchan', '親の連荘', [['tenpai', 'テンパイ'], ['agari', 'アガリ'], ['none', 'なし']], 'tenpai'],
['agariYame', 'アガリやめ', onoff, false],
['tenpaiYame', 'テンパイやめ', onoff, false],
['lastKyotaku', '終局時の供託', [['top', 'トップ取り'], ['lost', '取り残し']], 'top'],
]],
['ドラ・一発', [
['aka', '赤ドラ', [[0, 'なし'], [3, '3枚'], [4, '4枚']], 3],
['ippatsu', '一発', onoff, true],
['ura', '裏ドラ', onoff, true],
['kanDora', '槓ドラ', onoff, true],
['kanUra', '槓裏', onoff, true],
['kanDoraTiming', '明槓・加槓の槓ドラ', [['now', '即めくり'], ['late', '打牌のとき']], 'now'],
]],
['鳴き', [
['kuitan', '喰いタン', onoff, true],
['kuikae', '喰い替え', [['forbid', 'なし'], ['suji', 'スジのみ可'], ['ok', 'あり']], 'forbid'],
['pao', '包（大三元・大四喜）', onoff, true],
['paoKan', '包（四槓子）', onoff, true],
['daiminkanPay', '大明槓の責任払い', onoff, false],
]],
['リーチ', [
['riichiLow', '1,000点未満のリーチ', [[true, '可'], [false, '不可']], true],
['riichiLast', 'ツモ番なしリーチ', [[true, '可'], [false, '不可']], true],
['riichiFuriten', 'フリテンリーチ', [[true, '可'], [false, '不可']], true],
['riichiAnkan', 'リーチ後の暗槓', [[true, '面子が変わらなければ可'], [false, '不可']], true],
]],
['アガリ', [
['multiRon', '同時ロン', [['head', 'アタマハネ'], ['double', 'ダブロン（三家和は流局）'], ['triple', 'トリロンまで']], 'head'],
['kokushiAnkan', '国士の暗槓搶槓', onoff, false],
['renhou', '人和', [['none', 'なし'], ['mangan', '満貫'], ['yakuman', '役満']], 'none'],
['nagashi', '流し満貫', onoff, false],
]],
['点数', [
['kiriage', '切り上げ満貫', onoff, true],
['pinfuTsumo', 'ピンフツモ', onoff, true],
['renpuFu', '連風牌の雀頭', [[2, '2符'], [4, '4符']], 2],
['rinshanFu', '嶺上ツモの2符', onoff, true],
['kazoe', '13翻以上', [[false, '三倍満'], [true, '数え役満']], false],
['multiYakuman', '役満の複合', onoff, true],
['doubleYakuman', 'ダブル役満（単騎など）', onoff, false],
['honbaPoints', '1本場', [[300, '300点'], [1500, '1,500点']], 300],
]],
['流局', [
['notenPay', 'ノーテン罰符', onoff, true],
['kyuushu', '九種九牌', onoff, false],
['suufon', '四風連打', onoff, false],
['suucha', '四家立直', onoff, false],
['suukan', '四槓散了', onoff, false],
]],
];
export const RULE_ITEMS = RULE_GROUPS.flatMap(([, items]) =>
items.map(([key, label, options, standard]) => ({ key, label, options, standard })));
export const MLEAGUE = Object.freeze(Object.fromEntries(RULE_ITEMS.map((r) => [r.key, r.standard])));
export function makeRules(custom = {}) {
const rules = {};
for (const { key, options, standard } of RULE_ITEMS) {
rules[key] = options.some(([v]) => v === custom?.[key]) ? custom[key] : standard;
}
rules.returnPoints = Math.max(rules.returnPoints, rules.startPoints);
return rules;
}
