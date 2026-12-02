function main(config) {
  // === 自定义代理网站列表（独立走「自用分流」策略组） ===
  const CUSTOM_GROUP_NAME = "自用分流";
  const customProxyUrls = [
    "https://api.ip.sb/",
    "https://clash.md/",
    "https://ip.net.coffee/",
    "https://covart.cc/",
    "https://tmdb.org/",
    "https://themoviedb.org/",
    "https://fly-up.streamlit.app/",
    "https://ord-sel.streamlit.app/",
  ];

  // === 1. 开启 TLS/QUIC SNI 嗅探 + 关闭双栈 IPv6 ===
  config.sniffer ??= {};
  config.sniffer.enable = true;
  config.sniffer["override-destination"] ??= true;

  config.ipv6 = false;
  config.dns ??= {};
  config.dns.ipv6 = false;

  // === 2. 获取节点列表 ===
  config["proxy-groups"] ??= [];

  const allNodes = [...new Set(
    (config.proxies ?? [])
      .map(proxy => proxy?.name)
      .filter(Boolean)
  )];

  const nonHkNodes = allNodes.filter(name => !/HK|香港/i.test(name));

  const groupSet = new Set(config["proxy-groups"].map(item => item?.name));
  const preferredSiriGroups = ["AI 工具", "Plus Advantage"].filter(name => groupSet.has(name));

  const siriNodes = [...new Set([
    ...preferredSiriGroups,
    ...nonHkNodes
  ])];

  const customGroupNodes = [...new Set([
    ...(groupSet.has("Plus Advantage") ? ["Plus Advantage"] : []),
    "DIRECT",
    ...allNodes
  ])];

  // === 3. 重建「Siri AI」与「自用分流」，并按顺序排列：Plus Advantage → AI 工具 → Siri AI → 自用分流 → 其余 ===
  const baseGroups = config["proxy-groups"].filter(
    item => item.name !== "Siri AI" && item.name !== CUSTOM_GROUP_NAME
  );

  const pinnedNames = ["Plus Advantage", "AI 工具"];
  const pinnedGroups = pinnedNames
    .map(name => baseGroups.find(item => item.name === name))
    .filter(Boolean);
  const restGroups = baseGroups.filter(item => !pinnedNames.includes(item.name));

  config["proxy-groups"] = [
    ...pinnedGroups,
    {
      name: "Siri AI",
      type: "select",
      proxies: siriNodes.length > 0 ? siriNodes : ["DIRECT"]
    },
    {
      name: CUSTOM_GROUP_NAME,
      type: "select",
      proxies: customGroupNodes.length > 0 ? customGroupNodes : ["DIRECT"]
    },
    ...restGroups
  ];

  // === 4. Siri AI & Apple PCC 全量分流规则 ===
  const customRules = [
    // 国内服务直连（保证本地定位与 Apple 国内 CDN 加速）
    "DOMAIN-SUFFIX,snssdk.com,DIRECT",
    "DOMAIN-SUFFIX,apps.mzstatic.com,DIRECT",
    "DOMAIN-SUFFIX,amap.com,DIRECT",
    "DOMAIN-SUFFIX,autonavi.com,DIRECT",
    "DOMAIN-SUFFIX,amapauto.com,DIRECT",
    "DOMAIN-KEYWORD,ssl-cn.ls.apple.com,DIRECT",
    "DOMAIN-KEYWORD,cn-ssl.ls.apple.com,DIRECT",
    "DOMAIN-SUFFIX,gs-loc-cn.apple.com,DIRECT",
    "DOMAIN-SUFFIX,ls-cn.apple.com,DIRECT",

    // Siri AI & Apple 智能 / PCC 全量代理
    "DOMAIN-SUFFIX,guzzoni.apple.com,Siri AI",
    "DOMAIN-SUFFIX,smoot.apple.com,Siri AI",
    "DOMAIN-SUFFIX,siri.apple.com,Siri AI",
    "DOMAIN-SUFFIX,api-siri-prod.apple.com,Siri AI",
    "DOMAIN-SUFFIX,apple-relay.apple.com,Siri AI",
    "DOMAIN-SUFFIX,apple-relay.cloudflare.com,Siri AI",
    "DOMAIN-SUFFIX,apple-carry-relay.cloudflare.com,Siri AI",
    "DOMAIN-SUFFIX,apple-relay.fastly-edge.com,Siri AI",
    "DOMAIN-SUFFIX,apple-relay.akamaized.net,Siri AI",
    "DOMAIN-SUFFIX,apple-relay.mask.apple-dns.net,Siri AI",
    "DOMAIN-SUFFIX,cp4.cloudflare.com,Siri AI",
    "DOMAIN-WILDCARD,mask-*.icloud.com,Siri AI",
    "DOMAIN-SUFFIX,mask.icloud.com,Siri AI",
    "DOMAIN-SUFFIX,mask-h2.icloud.com,Siri AI",
    "DOMAIN-SUFFIX,mask-api.icloud.com,Siri AI",
    "DOMAIN-WILDCARD,mask-*.apple-dns.net,Siri AI",
    "DOMAIN-SUFFIX,mask.apple-dns.net,Siri AI",
    "DOMAIN-SUFFIX,mask-t.apple-dns.net,Siri AI",
    "DOMAIN-SUFFIX,mask-api.fe.apple-dns.net,Siri AI",
    "DOMAIN-SUFFIX,mask-api.fe2.apple-dns.net,Siri AI",
    "DOMAIN,gateway.fe2.apple-dns.net,Siri AI",
    "DOMAIN,default.fe2.apple-dns.net,Siri AI",
    "DOMAIN,probe.me.apple-dns.net,Siri AI",
    "DOMAIN,apac-mask.wrr.me.apple-dns.net,Siri AI",
    "DOMAIN-SUFFIX,ls.apple.com,Siri AI",
    "DOMAIN-SUFFIX,gateway.icloud.com,Siri AI",
    "DOMAIN-SUFFIX,probe.icloud.com,Siri AI",
    "DOMAIN-SUFFIX,metrics.icloud.com,Siri AI",
    "DOMAIN-SUFFIX,wps.apple.com,Siri AI",
    "DOMAIN-SUFFIX,apple-intelligence.apple.com,Siri AI",
    "DOMAIN-WILDCARD,*-issuer.apple.com,Siri AI",
    "DOMAIN-SUFFIX,issuer.apple.com,Siri AI",
    "DOMAIN-SUFFIX,ropes.apple.com,Siri AI",
    "DOMAIN-SUFFIX,gateway-oblivious.apple.com,Siri AI"
  ];

  // === 5. 自定义域名自动加入「自用分流」 ===
  const urlRules = customProxyUrls
    .map(url => {
      const host = url.trim()
        .replace(/^[a-zA-Z]+:\/\//, "")
        .split("/")[0]
        .split(":")[0];

      return host ? ("DOMAIN-SUFFIX," + host + "," + CUSTOM_GROUP_NAME) : null;
    })
    .filter(Boolean);

  customRules.push(...urlRules);

  // === 6. 幂等性更新规则：清理历史注入规则并置顶 ===
  config.rules ??= [];
  const customRuleSet = new Set(customRules);

  config.rules = config.rules.filter(rule => {
    const r = String(rule);
    return !r.endsWith(",Siri AI") &&
      !r.endsWith("," + CUSTOM_GROUP_NAME) &&
      !customRuleSet.has(r);
  });

  config.rules.unshift(...customRules);

  return config;
}
