"""Traditional tarot catalogue in display order."""
MAJOR_NAMES = "愚者 魔术师 女祭司 皇后 皇帝 教皇 恋人 战车 力量 隐者 命运之轮 正义 倒吊人 死神 节制 恶魔 高塔 星星 月亮 太阳 审判 世界".split()
MAJOR_EN = "The Fool|The Magician|The High Priestess|The Empress|The Emperor|The Hierophant|The Lovers|The Chariot|Strength|The Hermit|Wheel of Fortune|Justice|The Hanged Man|Death|Temperance|The Devil|The Tower|The Star|The Moon|The Sun|Judgement|The World".split("|")
ROMAN = "0 I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI XVII XVIII XIX XX XXI".split()
SUITS = {"w": ("权杖", "Wands"), "c": ("圣杯", "Cups"), "s": ("宝剑", "Swords"), "p": ("星币", "Pentacles")}
RANKS = "王牌 二 三 四 五 六 七 八 九 十 侍从 骑士 王后 国王".split()
RANK_EN = "Ace Two Three Four Five Six Seven Eight Nine Ten Page Knight Queen King".split()
TONES = {"m": ("#221a31","#795364","#efc7a4"), "w": ("#2c1828","#9e5947","#f4cc94"),
         "c": ("#122d3a","#44757c","#e5d3a8"), "s": ("#19243f","#586f96","#dfd4c3"),
         "p": ("#202d29","#687658","#efcf91")}

def catalogue():
    slugs = "fool magician priestess empress emperor hierophant lovers chariot strength hermit wheel justice hanged death temperance devil tower star moon sun judgement world".split()
    ids = [f"{i:02}-{slug}" for i,slug in enumerate(slugs)]
    cards = []
    for i, (key, cn, en) in enumerate(zip(ids, MAJOR_NAMES, MAJOR_EN, strict=True)):
        cards.append(dict(id=key, cn=cn, en=en, section="m", rank=i, mark=ROMAN[i]))
    for suit, (cn_suit, en_suit) in SUITS.items():
        for rank, (cn, en) in enumerate(zip(RANKS, RANK_EN, strict=True), 1):
            cards.append(dict(id=f"{suit}{rank:02}", cn=cn_suit+cn, en=f"{en} of {en_suit}", section=suit,
                              rank=rank, mark=ROMAN[rank] if rank <= 10 else ["P","N","Q","K"][rank-11]))
    return cards
