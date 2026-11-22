function main(config) {
  // === 自定义代理网站列表 ===
  const customProxyUrls = [
    "https://clash.md/",
    "https://ip.net.coffee/",
  ];

  // === 1. 开启 TLS/QUIC SNI 嗅探 + 关闭双栈 IPv6 ===
  config.sniffer ??= {};
  config.sniffer.enable = true;
  config.sniffer["override-destination"] ??= true;

  config.ipv6 = false;
  config.dns ??= {};
  config.dns.ipv6 = false;

  // === 2. 获取可用非港节点，并把「AI 工具」放在 Siri AI 首位 ===
  config["proxy-groups"] ??= [];

  const nonHkNodes = [...new Set(
    (config.proxies ?? [])
      .map(proxy => proxy?.name)
      .filter(name => name && !/HK|香港/i.test(name))
  )];

  const groupSet = new Set(config["proxy-groups"].map(item => item?.name));
  const preferredGroups = ["AI 工具", "Plus Advantage"].filter(name => groupSet.has(name));

  const siriNodes = [...new Set([
    ...preferredGroups,
    ...nonHkNodes
  ])];

  // === 3. 重建 Siri AI 代理组并置顶 ===
  config["proxy-groups"] = config["proxy-groups"].filter(
    item => item.name !== "Siri AI"
  );

  config["proxy-groups"].unshift({
    name: "Siri AI",
    type: "select",
    proxies: siriNodes.length > 0 ? siriNodes : ["DIRECT"]
  });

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
    "DOMAIN,api.ip.sb,Siri AI",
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

  // === 自定义域名自动加入代理 ===
  const urlRules = customProxyUrls
    .map(url => {
      const host = url.trim()
        .replace(/^[a-zA-Z]+:\/\//, "")
        .split("/")[0]
        .split(":")[0];

      return host ? ("DOMAIN-SUFFIX," + host + ",Siri AI") : null;
    })
    .filter(Boolean);

  customRules.push(...urlRules);

  // === 幂等性更新规则：清理历史注入规则并置顶 ===
  config.rules ??= [];
  const customRuleSet = new Set(customRules);

  config.rules = config.rules.filter(rule =>
    !String(rule).endsWith(",Siri AI") && !customRuleSet.has(rule)
  );

  config.rules.unshift(...customRules);

  return config;
}