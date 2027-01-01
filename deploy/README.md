# 独立 Linux 生产部署

默认 npm run build 保持本机模式。云版由 Linux x64 构建，包含独立 Next.js 运行目录、同版 Node、公开样例、建表脚本和数据库操作脚本。只从干净的 Git 导出构建，严禁加入 .env、本机 SQLite、用户上传、私钥或会话文件。不需要在云端安装 npm 或给服务提供仓库凭据。

## 生成制品

在可信 Linux x64 环境使用与生产机兼容的 Node.js 22.20 或更高的 22.x 安全更新版本，确认 node:sqlite 可用。从干净的源码副本执行以下命令。不要在运行中的 Next.js 工作目录构建。每次创建新的输出目录。

```bash
npm ci --no-audit --no-fund
out=$(mktemp -d)
bash deploy/build-linux.sh "$out/site"
tar -C "$out/site" -czf "$out/site.tar.gz" .
sha256sum "$out/site.tar.gz"
```

运行部署测试前应核对文件清单，确保包内只有运行必需内容，使用受控传输和独立渠道核对摘要。部署包本身仅供内部使用。保留随依赖和公开样例附带的声明。

## 首次部署

1. 确认 Debian/Ubuntu、systemd、Nginx、端口和用户未冲突。预留回环 3418 和 TLS 8443。为程序包和脚本创建 root 专用的 /opt/ribotrust/incoming，程序包用不同名字区分版本。备份已有配置。禁止用同名文件覆盖无关项目。
2. 在 /etc/ribotrust/site.env 写入单行 RIBOTRUST_ORIGIN=https://主机名:8443，权限 0600。使用小写的完整外部 origin，不含路径、末尾斜线或通配符。此值与 Nginx 的主机配置需严格相同。回环来源始终可用，适用于 SSH 转发。应用忽略外部传来的代理来源标头。浏览器不同地址分别建立工作区。
3. 将 deploy/ribotrust.service 安装到 /etc/systemd/system/，使用 root 执行 bash deploy/install.sh /绝对路径/site.tar.gz 校验摘要。安装脚本仅适用于该站点，创建无登录用户 ribotrust，版本目录归 root，数据放在 /var/lib/ribotrust，缓存放在 /var/cache/ribotrust。服务仅监听回环，自动重启，内存上限 850 MiB。检查 systemctl is-active ribotrust 和 curl -fsS http://127.0.0.1:3418/api/health。
4. 通过 SSH 将本机 18443 转发到主机 127.0.0.1:3418 即可私密访问。不要映射到所有本机网卡。需要直接 HTTPS 访问时，配置受信任且名称匹配的证书，将 deploy/ribotrust.nginx 的 @HOST@ 替换为实际主机名并调整证书路径。使用交互式 htpasswd 为本服务单独生成 /etc/nginx/ribotrust.htpasswd，文件仅 root 和 Nginx 用户组可读。独立文件安装至 /etc/nginx/conf.d/ribotrust.conf。先 nginx -t，成功后再 systemctl reload nginx。仅对需要的来源授权安全组入站。仅内部演示使用自签名证书时应通过可信渠道核对指纹，不要关闭浏览器证书校验或使用敏感数据。
5. 外部未登录应为 401。验证授权后的健康检查、会话的 Secure / HttpOnly / SameSite、结构库、科研证据、写入与跨来源拒绝。重启服务检查数据保留。页面存储说明必须与部署位置匹配。代理口令仅用于限制演示访问，浏览器工作区仍依赖 Cookie，不提供用户账号、授权共享或跨设备恢复。云端导入文件及备份会保留在服务器，未经授权不得上传。面向公众开放前核实备案、访问控制、证书、容量与数据保留策略。

## 更新及恢复

- 备份时切换至 /opt/ribotrust/current，使用 runuser -u ribotrust -- ./node scripts/database.mjs backup，确认副本通过 quick_check，受控保存并监测磁盘。备份位于 /var/lib/ribotrust/backups，不属于异地备份。删除结构不会同步清除历史备份。
- 记录 readlink -f /opt/ribotrust/current。用新包和 SHA-256 调用 install.sh，脚本对现有数据库做备份并尝试切换到新目录，健康检查超时则恢复先前链接。切换期间会有短暂重启。停止服务后可用 ln -s 创建指向已核验旧版本的临时链接，再用 mv -Tf 原子替换 current 并启动服务。数据库不兼容时先保全当前库及 WAL，再按 BACKEND.md 恢复匹配的备份。脚本不执行降级迁移。首次安装失败没有旧版可恢复，应停用新服务与独立入口进行排查。
- 通过 journalctl -u ribotrust 和 systemctl status ribotrust 排查。反向代理不记录访问日志，运维人员仍需保护错误日志、密码文件与数据目录。回滚入口仅撤回本站独立配置，nginx -t 通过后 reload，其他站点不受影响。
