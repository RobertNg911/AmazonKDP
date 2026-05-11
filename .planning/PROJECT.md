# Amazon KDP Automation System

## What This Is

Hệ thống AI Agent tự động hóa toàn bộ quy trình xuất bản sách low-content (journal, coloring, activity) lên Amazon KDP. Một người vận hành với 8 AI Agent chạy >95% quy trình — từ nghiên cứu ngách, tạo nội dung, thiết kế bìa, viết listing, kiểm tra chất lượng, chạy ads đến phân tích hiệu suất.

## Core Value

Tự động hóa toàn bộ pipeline KDP để một người có thể vận hành như cả một team — publish 20-100 sách/tháng với chất lượng ổn định.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Agent 1 — Niche Hunter: Nghiên cứu + validate 20 ngách có tiềm năng
- [ ] Agent 2 — Manuscript Generator: Tạo nội dung sách low-content (journal, coloring, activity) → PDF chuẩn KDP
- [ ] Agent 3 — Cover Designer: Tạo bìa sách bằng prompt + image → cover đúng size KDP
- [ ] Agent 4 — Listing Copywriter: Viết title, subtitle, description, keywords → listing tối ưu SEO Amazon
- [ ] Agent 5 — Quality Reviewer: Check toàn bộ trước khi publish → checklist GO / NO GO
- [ ] Agent 6 — Ads Manager: Setup campaign, chọn keyword, đề xuất bid → ads ready to launch
- [ ] Agent 7 — Performance Analyst: Phân tích data bán hàng → plan tối ưu hàng tuần
- [ ] Agent 8 — Master Orchestrator: Nối toàn bộ pipeline — input chọn ngách → output 1 cuốn sách hoàn chỉnh + live trên Amazon

### Out of Scope

- Sách high-content (fiction, non-fiction dài) — tập trung vào low-content trước
- Web UI dashboard — chạy qua CLI/Agent trực tiếp
- Print-on-demand ngoài Amazon (IngramSpark, v.v.) — chỉ KDP

## Context

- Đã test nhẹ: 13 đơn đầu tiên, quy trình chạy mượt ~95%
- Mỗi Agent = 1 nhiệm vụ rõ ràng, biến mỗi bước quy trình thành Agent riêng
- Triết lý: chia nhỏ quy trình → biến mỗi bước thành Agent → nối lại thành hệ thống
- Đang ở giai đoạn: scale số lượng sách, tối ưu ads, nhân bản hệ thống

## Constraints

- **Tech Stack**: Node.js + Groq AI — toàn bộ hệ thống chạy trên stack này
- **Nhân lực**: 1 người vận hành — mọi thứ phải tự động >95%
- **Target**: <$5K/month thu nhập phụ
- **Quy mô**: 1-5 ngách cùng lúc, 20-100 sách/tháng
- **Budget**: Chi phí API/host phải thấp — không dùng model đắt tiền

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Node.js + Groq AI | Chi phí thấp, inference nhanh, phù hợp automation | — Pending |
| 8 Agent riêng biệt | Mỗi Agent focus 1 nhiệm vụ, dễ maintain & mở rộng | — Pending |
| Low-content trước | Dễ tự động hóa, validation nhanh, không cần chất lượng văn chương cao | — Pending |

---
*Last updated: 2026-05-11 after project initialization*
