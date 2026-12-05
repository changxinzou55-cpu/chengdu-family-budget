export type Product = {
  name: string;
  aliases: readonly string[];
  category: string;
  source: string;
  url: string;
  date?: string;
  options: readonly { spec: string; yuan: number; storage?: string }[];
};

type ListedProduct = Pick<Product, "name" | "aliases" | "category"> & {
  spec: string;
  yuan: number;
  storage?: string;
};

const observedOn = "2026-12-04";

function listing({ spec, yuan, storage, ...product }: ListedProduct, source: string, url: string): Product {
  return { ...product, source, url, date: observedOn, options: [{ spec, yuan, storage }] };
}

function youpin(id: string, entry: ListedProduct) {
  return listing(entry, "小米有品 · 页面价", "https://www.xiaomiyoupin.com/detail?gid=" + id);
}

function ikea(path: string, entry: ListedProduct) {
  return listing(entry, "宜家中国 · 页面价", "https://www.ikea.cn/cn/zh/p/" + path + "/");
}

export const additionalProducts: readonly Product[] = [
  listing({ name: "iPhone 16", aliases: ["iPhone 16", "苹果16"], category: "phone", spec: "128GB", yuan: 5999, storage: "128gb" },
    "Apple 中国大陆", "https://www.apple.com.cn/shop/buy-iphone/iphone-16"),
  {
    name: "Apple Watch SE 3", aliases: ["Apple Watch SE 3", "苹果手表SE3", "苹果手表SE第三代"], category: "watch",
    source: "Apple 中国大陆", url: "https://www.apple.com.cn/shop/buy-watch/apple-watch-se", date: observedOn,
    options: [{ spec: "GPS · 起价", yuan: 1999 }, { spec: "GPS + 蜂窝网络 · 起价", yuan: 2399 }],
  },
  listing({ name: "Xiaomi 17", aliases: ["Xiaomi 17", "小米17"], category: "phone", spec: "基础配置 · 起价", yuan: 5099 },
    "小米商城", "https://www.mi.com/a/h/86816.html"),
  listing({ name: "Xiaomi 17 Pro", aliases: ["Xiaomi 17 Pro", "小米17 Pro"], category: "phone", spec: "基础配置 · 起价", yuan: 5699 },
    "小米商城", "https://www.mi.com/a/h/86816.html"),
  listing({ name: "Xiaomi 17 Pro Max", aliases: ["Xiaomi 17 Pro Max", "小米17 Pro Max"], category: "phone", spec: "基础配置 · 起价", yuan: 6999 },
    "小米商城", "https://www.mi.com/a/h/86816.html"),
  listing({ name: "REDMI Book 14 2025", aliases: ["REDMI Book 14 2025", "红米Book14 2025"], category: "laptop", spec: "2025款 · 基础配置起价", yuan: 3699 },
    "小米商城", "https://www.mi.com/a/h/86816.html"),
  youpin("156261", { name: "米家智能快煮电饭煲", aliases: ["米家智能快煮电饭煲", "小米智能快煮电饭煲"], category: "rice-cooker", spec: "5L", yuan: 299 }),
  youpin("167361", { name: "米家空气炸锅 N1", aliases: ["米家空气炸锅N1", "小米空气炸锅N1"], category: "air-fryer", spec: "5L · 白色", yuan: 199 }),
  youpin("161613", { name: "米家智能空气炸锅嫩烤版", aliases: ["米家智能空气炸锅嫩烤版", "米家空气炸锅嫩烤版"], category: "air-fryer", spec: "6.5L · 嫩烤版", yuan: 449 }),
  youpin("155836", { name: "米家恒温电水壶 2", aliases: ["米家恒温电水壶2", "米家恒温水壶2"], category: "kettle", spec: "恒温版", yuan: 149 }),
  youpin("157056", { name: "米家恒温电水壶 2 Pro", aliases: ["米家恒温电水壶2 Pro", "米家恒温水壶2 Pro"], category: "kettle", spec: "Pro版", yuan: 189 }),
  youpin("109632", { name: "米家智能微波炉", aliases: ["米家智能微波炉"], category: "microwave", spec: "20L · 智能版", yuan: 429 }),
  youpin("177126", { name: "米家智能微波炉节能版", aliases: ["米家智能微波炉节能版"], category: "microwave", spec: "20L · 节能版", yuan: 469 }),
  youpin("168921", { name: "米家电磁炉 N1", aliases: ["米家电磁炉N1", "小米电磁炉N1"], category: "induction", spec: "N1", yuan: 179 }),
  youpin("175975", { name: "米家三门冰箱 2025款", aliases: ["米家三门冰箱2025款", "米家冰箱三门2025款"], category: "fridge", spec: "256L · 三门 · 2025款 · 白色", yuan: 1899 }),
  youpin("162715", { name: "米家超净洗滚筒洗衣机", aliases: ["米家洗衣机超净洗滚筒", "米家超净洗滚筒洗衣机"], category: "washer", spec: "10kg · 滚筒 · 冰白", yuan: 1399 }),
  youpin("140906", { name: "米家空调巨省电", aliases: ["米家空调巨省电", "小米空调巨省电"], category: "ac", spec: "1.5匹 · 新一级能效", yuan: 1899 }),
  youpin("125958&pid=179706", { name: "米家落地扇", aliases: ["米家落地扇", "小米落地扇"], category: "fan", spec: "白色 · 落地款", yuan: 219 }),
  youpin("165142", { name: "米家空气净化器 5S", aliases: ["米家空气净化器5S", "小米空气净化器5S"], category: "purifier", spec: "5S", yuan: 1099 }),
  youpin("182267", { name: "米家空气净化器 6 Pro", aliases: ["米家空气净化器6 Pro", "小米空气净化器6 Pro"], category: "purifier", spec: "6 Pro", yuan: 2199 }),
  youpin("185835", { name: "REDMI 电视 A55 2027", aliases: ["REDMI电视A55 2027", "红米电视A55 2027", "REDMI电视A55", "红米电视A55"], category: "tv", spec: "55英寸 · 2027款 · 一级能效", yuan: 1649 }),
  youpin("176409", { name: "REDMI 显示器 G27", aliases: ["REDMI显示器G27", "红米显示器G27"], category: "monitor", spec: "27英寸 · G27", yuan: 649 }),
  youpin("183284", { name: "REDMI 显示器 G27Q 240Hz 2026", aliases: ["REDMI显示器G27Q 240Hz 2026", "红米显示器G27Q 240Hz 2026", "REDMI显示器G27Q 240Hz", "红米显示器G27Q 240Hz"], category: "monitor", spec: "27英寸 · 240Hz · 2026款", yuan: 869 }),
  ikea("linnmon-li-meng-adils-a-di-si-zhuo-zi-bai-se-s09246408", { name: "宜家 LINNMON / ADILS 书桌", aliases: ["LINNMON / ADILS", "利蒙阿迪斯", "利蒙/阿迪斯"], category: "desk", spec: "100×60厘米 · 白色", yuan: 179 }),
  ikea("micke-mi-ke-shu-zhuo-bai-se-80354276", { name: "宜家 MICKE 米克书桌", aliases: ["MICKE", "米克书桌"], category: "desk", spec: "105×50厘米 · 白色", yuan: 699 }),
  ikea("valevag-wa-le-wo-ge-dai-zhuang-dan-huang-chuang-dian-chao-ying-qian-lan-se-70569989", { name: "宜家 VALEVÅG 瓦勒沃格床垫", aliases: ["VALEVÅG", "VALEVAG", "瓦勒沃格"], category: "mattress", spec: "150×200厘米 · 超硬 · 浅蓝色", yuan: 1799 }),
  ikea("klippan-2-seat-sofa-bomstad-black-10399315", { name: "宜家 KLIPPAN 克利帕沙发", aliases: ["KLIPPAN", "克利帕"], category: "sofa", spec: "双人 · 邦斯塔黑色", yuan: 1999 }),
  ikea("kallax-qia-lai-ke-ge-jia-dan-yuan-fang-bai-se-xiang-mu-wen-70522534", { name: "宜家 KALLAX 卡莱克搁架", aliases: ["KALLAX搁架", "卡莱克搁架", "卡莱克置物架"], category: "shelf", spec: "112×112厘米 · 仿白色橡木纹", yuan: 599 }),
  ikea("raskog-la-si-ke-shou-tui-che-bai-se-20586788", { name: "宜家 RÅSKOG 拉斯克手推车", aliases: ["RÅSKOG", "RASKOG", "拉斯克手推车"], category: "storage-cart", spec: "白色", yuan: 179 }),
  ikea("antilop-an-di-luo-gao-jiao-yi-qian-lan-se-yin-se-s09275636", { name: "宜家 ANTILOP 安迪洛高脚椅", aliases: ["ANTILOP", "安迪洛高脚椅", "安迪洛餐椅"], category: "high-chair", spec: "浅蓝色 / 银色", yuan: 99.99 }),
  ikea("vardagen-wa-da-en-dai-gai-zhong-shi-chao-cai-guo-tan-gang-30488382", { name: "宜家 VARDAGEN 瓦达恩炒锅", aliases: ["VARDAGEN炒锅", "瓦达恩炒锅"], category: "wok", spec: "30厘米 · 碳钢 · 带盖", yuan: 99.99 }),
  ikea("ikea-365-frying-pan-stainless-steel-30582737", { name: "宜家 IKEA 365+ 煎锅", aliases: ["IKEA 365+煎锅", "宜家365+煎锅"], category: "frying-pan", spec: "28厘米 · 不锈钢", yuan: 129 }),
  ikea("utsadd-scratching-mat-natural-30595947", { name: "宜家 UTSÅDD 乌萨德猫抓板", aliases: ["UTSÅDD抓板", "UTSADD抓板", "乌萨德抓板", "乌萨德猫抓板"], category: "cat-scratcher", spec: "25×63厘米 · 自然色", yuan: 39.99 }),
];

export const additionalCategories = [
  { label: "智能手表", id: "watch", aliases: ["智能手表", "苹果手表", "applewatch"] },
  { label: "电饭煲", id: "rice-cooker", aliases: ["电饭煲", "电饭锅", "智能电饭煲", "米家电饭煲", "小米电饭煲", "煮饭锅"] },
  { label: "空气炸锅", id: "air-fryer", aliases: ["空气炸锅", "空气锅", "炸锅", "米家空气炸锅", "小米空气炸锅"] },
  { label: "电水壶", id: "kettle", aliases: ["电水壶", "烧水壶", "热水壶", "电热水壶", "米家电水壶", "小米电水壶"] },
  { label: "微波炉", id: "microwave", aliases: ["微波炉", "米家微波炉", "小米微波炉", "智能微波炉"] },
  { label: "电磁炉", id: "induction", aliases: ["电磁炉", "米家电磁炉", "小米电磁炉"] },
  { label: "冰箱", id: "fridge", aliases: ["冰箱", "电冰箱", "三门冰箱", "米家冰箱", "小米冰箱"] },
  { label: "洗衣机", id: "washer", aliases: ["洗衣机", "滚筒洗衣机", "米家洗衣机", "小米洗衣机"] },
  { label: "空调", id: "ac", aliases: ["空调", "壁挂空调", "挂机空调", "米家空调", "小米空调"] },
  { label: "电风扇", id: "fan", aliases: ["电风扇", "风扇", "落地扇", "落地风扇", "米家电风扇", "小米电风扇"] },
  { label: "空气净化器", id: "purifier", aliases: ["空气净化器", "净化器", "米家空气净化器", "小米空气净化器"] },
  { label: "电视", id: "tv", aliases: ["电视", "电视机", "红米电视", "redmi电视", "液晶电视"] },
  { label: "显示器", id: "monitor", aliases: ["显示器", "电脑显示器", "电脑屏幕", "红米显示器", "redmi显示器"] },
  { label: "书桌", id: "desk", aliases: ["书桌", "办公桌", "电脑桌", "学习桌", "写字桌", "宜家书桌"] },
  { label: "床垫", id: "mattress", aliases: ["床垫", "弹簧床垫", "宜家床垫"] },
  { label: "沙发", id: "sofa", aliases: ["沙发", "双人沙发", "宜家沙发"] },
  { label: "置物架", id: "shelf", aliases: ["置物架", "搁架", "搁架单元", "收纳架", "宜家置物架"] },
  { label: "收纳推车", id: "storage-cart", aliases: ["收纳推车", "置物推车", "厨房小推车", "宜家手推车"] },
  { label: "儿童餐椅", id: "high-chair", aliases: ["儿童餐椅", "宝宝餐椅", "婴儿餐椅", "儿童高脚椅", "宜家儿童餐椅"] },
  { label: "炒锅", id: "wok", aliases: ["炒锅", "炒菜锅", "中式炒锅", "碳钢炒锅"] },
  { label: "煎锅", id: "frying-pan", aliases: ["煎锅", "平底锅", "平底煎锅", "不锈钢煎锅"] },
  { label: "猫抓板", id: "cat-scratcher", aliases: ["猫抓板", "猫咪抓板", "磨爪板", "宜家猫抓板"] },
] as const;
