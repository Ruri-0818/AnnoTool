# AnnoTool 开源清理报告 (Sanitization Report)

> 扫描日期: 2026-05-09
> 扫描目录: /root/hermes_ws/my_work
> 基于项目: robot-ap-demo (RuoYi-Vue3 + 标注模块)

---

## 一、扫描结果概览

| 严重级别 | 数量 | 说明 |
|---------|------|------|
| 🔴 CRITICAL | 8 | 密码、数据库连接串、云服务凭证、API密钥 |
| 🟠 HIGH | 12 | 公司名、内部域名、版权归属、品牌Logo |
| 🟡 MEDIUM | 6 | 业务逻辑模块（客户管理等）、内部URL引用 |
| 🟢 LOW | 3 | RuoYi框架默认配置、编码风格 |

---

## 二、CRITICAL - 必须清除（密钥/凭证/数据库）

### 2.1 数据库连接串 - 腾讯云CynosDB
- **文件**: `robot-ap-demo-admin/ruoyi-admin/src/main/resources/application-druid.yml` (第9行)
- **内容**: `jdbc:mysql://sh-cynosdbmysql-grp-m5pionko.sql.tencentcdb.com:20405/application_test`
- **风险**: 暴露真实数据库地址、端口、数据库名
- **处理**: 替换为环境变量 `${DB_HOST}`, `${DB_PORT}`, `${DB_NAME}`

### 2.2 数据库密码
- **文件**: `robot-ap-demo-admin/ruoyi-admin/src/main/resources/application-druid.yml` (第11行)
- **内容**: `password: Passw0rd!`
- **风险**: 真实数据库密码泄露
- **处理**: 替换为 `${DB_PASSWORD}`

### 2.3 Redis密码
- **文件**: `robot-ap-demo-admin/ruoyi-admin/src/main/resources/application.yml` (第77行)
- **内容**: `password: root`
- **处理**: 替换为 `${REDIS_PASSWORD}`

### 2.4 JWT Token密钥
- **文件**: `robot-ap-demo-admin/ruoyi-admin/src/main/resources/application.yml` (第96行)
- **内容**: `secret: abcdefghijklmnopqrstuvwxyz`
- **处理**: 替换为 `${JWT_SECRET}` 并在README说明如何生成

### 2.5 Druid监控密码
- **文件**: `robot-ap-demo-admin/ruoyi-admin/src/main/resources/application-druid.yml` (第51行)
- **内容**: `login-username: ruoyi`, `login-password: 123456`
- **处理**: 替换为环境变量或移除

### 2.6 硬编码公网IP
- **文件**: `robot-ap-demo-ui/vite.config.ts` (第5-6行)
- **内容**: 
  ```
  // const baseUrl = 'http://114.132.52.112/prod-api/'
  // const baseUrl = "http://62.234.20.5:8099";
  ```
- **风险**: 暴露内部服务器公网IP
- **处理**: 删除这些注释行

### 2.7 文件上传路径
- **文件**: `robot-ap-demo-admin/ruoyi-admin/src/main/resources/application.yml`
- **内容**: `profile: D:/ruoyi/uploadPath`
- **处理**: 替换为 `${UPLOAD_PATH}` 或使用相对路径

---

## 三、HIGH - 公司信息/品牌/版权

### 3.1 RuoYi品牌名称（全项目）
- **范围**: 全项目约200+处引用 `com.ruoyi` 包名、`ruoyi` 变量名
- **文件清单**:
  - 所有Java源文件: `package com.ruoyi.*`
  - 前端: `src/utils/ruoyi.js`, `settings.js`, 多个Vue组件
  - 配置: `application.yml` (name: RuoYi)
  - SQL: `ry_20250417.sql`
- **处理**: RuoYi是开源框架，保留引用但需确认许可协议（Apache 2.0）。若需完全去品牌化则需大量重构，**建议保留并遵守RuoYi的Apache 2.0许可**

### 3.2 RuoYi版权声明
- **文件**: 
  - `robot-ap-demo-ui/src/settings.js` 第55行: `Copyright © 2018-2025 RuoYi. All Rights Reserved.`
  - `robot-ap-demo-ui/src/views/register.vue` 第73行
  - `src/utils/ruoyi.js` 第3行: `Copyright (c) 2019 ruoyi`
  - `src/directive/permission/hasPermi.js` 第3行
  - `src/directive/permission/hasRole.js` 第3行
  - `src/directive/common/copyText.js` 第3行
- **处理**: 保留原始RuoYi版权（Apache 2.0要求），添加AnnoTool自己的版权

### 3.3 RuoYi官网链接
- **文件**:
  - `robot-ap-demo-ui/README.md` 第65-66行: `http://vue.ruoyi.vip`, `http://doc.ruoyi.vip`
  - `robot-ap-demo-ui/src/components/RuoYi/Doc/index.vue`: `http://doc.ruoyi.vip/ruoyi-vue`
  - `robot-ap-demo-ui/vite/plugins/compression.js`: `http://doc.ruoyi.vip`
  - `robot-ap-demo-ui/src/views/monitor/job/index.vue`: `com.ruoyi.quartz.task.RyTask`
  - SQL第164行: `http://ruoyi.vip`
- **处理**: 保留作为框架出处引用

### 3.4 若依科技/公司组织架构数据
- **文件**: `robot-ap-demo-admin/sql/ry_20250417.sql`
- **内容**: 
  - `'若依科技'`, `'深圳总公司'`, `'长沙分公司'`
  - 联系人 `'若依'`, 手机号 `'15888888888'`, 邮箱 `'ry@qq.com'`
- **处理**: 这是RuoYi框架的默认演示数据。若保留需替换为通用演示数据

### 3.5 前端页面标题
- **文件**: 
  - `robot-ap-demo-ui/.env.development`: `VITE_APP_TITLE = 具身数据标注`
  - `robot-ap-demo-ui/.env.production`: `VITE_APP_TITLE = 具身数据标注`
  - `robot-ap-demo-ui/.env.staging`: `VITE_APP_TITLE = 若依管理系统`
- **处理**: 统一为新项目名称（如 "AnnoTool - 数据标注工具"）

### 3.6 项目名称 "robot-ap-demo"
- **说明**: 目录名和package.json中的项目名包含 `robot-ap-demo`
- **处理**: 重命名为 `annotool` 或类似名称

### 3.7 欢迎页面中文标语
- **文件**: `robot-ap-demo-ui/src/views/index.vue` 第84行
- **内容**: `具身数据标注 - 高效、准确、智能`
- **处理**: 替换为新项目标语

### 3.8 阿里云折扣链接
- **文件**: `robot-ap-demo-ui/README.md` 第17行
- **内容**: `http://aly.ruoyi.vip`, `http://txy.ruoyi.vip`
- **处理**: 删除（RuoYi推广链接）

### 3.9 前端Logo
- **文件**: `robot-ap-demo-ui/src/assets/logo/logo.svg`
- **处理**: 检查是否为RuoYi默认Logo，若是则可保留或替换为AnnoTool Logo

### 3.10 QQ图标
- **文件**: `robot-ap-demo-ui/src/assets/icons/svg/qq.svg`
- **处理**: 若不需QQ分享功能则删除

### 3.11 支付图片
- **文件**: `robot-ap-demo-ui/src/assets/images/pay.png`
- **处理**: 删除（RuoYi捐赠图片）

---

## 四、MEDIUM - 业务逻辑模块

### 4.1 客户管理模块
- **文件**:
  - `robot-ap-demo-ui/src/views/customer/customer/index.vue` - 客户管理页面
  - `robot-ap-demo-admin/ruoyi-admin/src/main/java/com/ruoyi/modules/customer/domain/Customers.java`
- **说明**: `companyName` 字段、客户CRUD逻辑
- **处理**: 评估是否属于公司内部业务逻辑，若不通用则移除该模块

### 4.2 部门管理/组织架构
- **文件**: SQL中的 `sys_dept` 表及数据
- **说明**: 包含公司组织架构数据
- **处理**: 保留表结构，替换演示数据为通用数据

### 4.3 任务/质检相关模块
- **文件**:
  - `robot-ap-demo-ui/src/views/tasks/dialogs/QualityCheckRecords.vue`
  - `robot-ap-demo-ui/src/views/tasks/dialogs/QualityCheckFormDialog.vue`
- **处理**: 评估是否保留标注工具的质检功能（可能是核心功能）

### 4.4 标注模块（核心业务）
- **文件**:
  - `robot-ap-demo-ui/src/views/dataset-video-mark/` - 视频标注
  - `robot-ap-demo-ui/src/views/ts-video-mark/` - 时间序列视频标注
  - `robot-ap-demo-ui/src/views/data-mark/` - 数据标注
- **处理**: 这些是AnnoTool的核心功能，**必须保留**

### 4.5 若依演示数据（SQL）
- **文件**: `robot-ap-demo-admin/sql/ry_20250417.sql`
- **说明**: 包含约164行以上的INSERT语句，含演示部门、用户、菜单数据
- **处理**: 清除公司特定的演示数据，保留表结构

### 4.6 RuoYi框架配置文件
- **文件**: `robot-ap-demo-admin/ruoyi-admin/src/main/resources/application.yml`
- **说明**: 含 `ruoyi.name: RuoYi`, `ruoyi.version: 3.8.9` 等框架配置
- **处理**: 替换项目名称和版本信息

---

## 五、LOW - 框架默认配置

### 5.1 Maven阿里云仓库
- **文件**: `robot-ap-demo-admin/pom.xml` 第243-255行
- **内容**: `https://maven.aliyun.com/repository/public`
- **处理**: 保留（公共Maven仓库，非敏感信息）

### 5.2 IP查询服务
- **文件**: `robot-ap-demo-admin/ruoyi-common/src/main/java/com/ruoyi/common/utils/ip/AddressUtils.java` 第22行
- **内容**: `http://whois.pconline.com.cn/ipJson.jsp`
- **处理**: 保留（公共API）

### 5.3 默认端口配置
- **文件**: `application.yml` 第18行: `port: 8099`
- **处理**: 保留（可选）

---

## 六、新项目 AnnoTool 清理检查清单

### 🔴 必须完成（CRITICAL）

- [ ] **替换所有数据库连接串** → 使用环境变量
  - `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`
- [ ] **替换Redis连接配置** → 使用环境变量
  - `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`
- [ ] **替换JWT密钥** → 使用环境变量 `JWT_SECRET`
  - 删除硬编码的 `abcdefghijklmnopqrstuvwxyz`
- [ ] **删除Druid默认密码** → 使用环境变量或移除
  - 删除 `login-username: ruoyi`, `login-password: 123456`
- [ ] **删除硬编码公网IP** → 删除 `114.132.52.112` 和 `62.234.20.5`
- [ ] **替换文件上传路径** → 使用 `${UPLOAD_PATH}`
  - 删除 `D:/ruoyi/uploadPath`
- [ ] **提供 .env.example** → 作为环境变量模板
- [ ] **创建 application.yml.example** → 不含真实值的配置模板

### 🟠 必须完成（HIGH）

- [ ] **更新项目名称** → 从 `robot-ap-demo` 改为 `annotool`
- [ ] **更新前端标题** → 从 "具身数据标注" 改为新名称
- [ ] **更新 .env 文件中的标题** → development/production/staging 统一
- [ ] **更新欢迎页面标语** → 删除 `具身数据标注 - 高效、准确、智能`
- [ ] **删除RuoYi推广链接** → aly.ruoyi.vip, txy.ruoyi.vip
- [ ] **删除RuoYi捐赠图片** → `src/assets/images/pay.png`
- [ ] **检查Logo** → 替换为AnnoTool Logo
- [ ] **更新版权声明** → 添加AnnoTool版权，保留RuoYi Apache 2.0许可
- [ ] **更新README** → 重写项目说明，移除RuoYi演示地址

### 🟡 建议完成（MEDIUM）

- [ ] **评估客户管理模块** → 是否保留 `views/customer/` 和 `modules/customer/`
- [ ] **清理SQL演示数据** → 删除公司组织架构的INSERT语句
- [ ] **清理application.yml** → 更新 `ruoyi.name`, `ruoyi.version`
- [ ] **添加 .gitignore** → 确保 `.env`, `application-local.yml` 不提交
- [ ] **创建配置文档** → 说明如何配置数据库、Redis等

### 🟢 可选完成（LOW）

- [ ] **保留Maven阿里云仓库** → 公共仓库，无需修改
- [ ] **保留IP查询API** → 公共服务，无需修改
- [ ] **更新pom.xml项目信息** → groupId, artifactId, description

---

## 七、文件变更优先级

### 优先级1: 立即处理（含敏感信息）
1. `ruoyi-admin/src/main/resources/application-druid.yml` - 数据库密码
2. `ruoyi-admin/src/main/resources/application.yml` - Redis密码 + JWT密钥
3. `robot-ap-demo-ui/vite.config.ts` - 删除注释中的公网IP
4. 创建 `.env.example` 和 `application.yml.example`

### 优先级2: 开源前处理
1. 更新所有 `.env` 文件的标题
2. 更新 `settings.js` 版权
3. 更新 `register.vue` 版权
4. 重写 `README.md`
5. 更新 `application.yml` 项目信息
6. 清理 `ry_20250417.sql` 中的公司数据

### 优先级3: 发布前优化
1. 评估并精简业务模块
2. 添加完整的 .gitignore
3. 编写贡献指南 (CONTRIBUTING.md)
4. 添加开源许可文件 (LICENSE)

---

## 八、许可协议提醒

- 项目基于 **RuoYi-Vue3** 框架，RuoYi 使用 **Apache 2.0** 许可协议
- 开源时必须：
  - 保留RuoYi原始版权和许可声明
  - 在NOTICE文件中注明使用了RuoYi
  - 如修改了RuoYi源码需标注修改内容
- 建议在项目根目录创建 `NOTICE` 文件，包含RuoYi的版权信息

---

## 九、总结

项目基于RuoYi-Vue3框架开发，主要风险点集中在：
1. **数据库连接串和密码**（腾讯云CynosDB地址暴露）
2. **JWT密钥硬编码**
3. **多个公网IP地址泄露**
4. **大量RuoYi品牌引用**（需保留但需正确标注许可）

标注工具的核心功能（视频标注、数据标注、图片序列控制等）无安全风险，可直接保留。

预计清理工作量：**2-3小时**（主要是配置文件替换和环境变量模板创建）
