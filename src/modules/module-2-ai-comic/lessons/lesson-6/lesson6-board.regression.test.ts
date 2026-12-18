/**
 * 文件说明：班级展示墙入口和座号提示回归。
 * 职责：核对安装目录、按班链接、无配置路径与座位分列，测试不打开校内站点。
 * 更新触发：展示墙地址约定或列范围变化。
 */
import { describe, expect, it } from "vitest"
import { lesson6BoardColumn, lesson6BoardUrl } from "./lesson6-board"

const clazz = "初一（4）班"
const base = "https://learn.example.edu/moodle"
const url = base + "/mod/board/view.php?id=123"
const configured = (value: unknown) => JSON.stringify({ [clazz]: value })

describe("课时 6 的班级展示墙", () => {
  it("只用当前班级和已配置学校目录对应的单个活动页", () => {
    expect(lesson6BoardUrl(clazz, base, configured(url))).toBe(url)
    expect(lesson6BoardUrl(clazz, base + "/", configured(url))).toBe(url)
    expect(lesson6BoardUrl("初一（1）班", base, configured(url))).toBeNull()
    expect(lesson6BoardUrl(clazz)).toBeNull()
    expect(lesson6BoardUrl(clazz, base, "{")).toBeNull()
    expect(lesson6BoardUrl(clazz, "http://learn.example.edu/moodle", configured(url))).toBeNull()
    expect(lesson6BoardUrl(clazz, "https://learn.example.edu", configured(url))).toBeNull()
  })

  it.each([null, [], {}, "javascript:alert(1)", "/mod/board/view.php?id=123", "http" + url.slice(5),
    url.replace("learn.", "teacher@learn."), url.replace(".edu/", ".edu.other/"), url + "&id=4",
    url + "&token=secret", url + "#external", url.replace("123", "0"), url.replace("123", "1e2"),
    url.replace("/mod/", "/other/../mod/"), url.replace("/board/", "/assign/"),
  ])("非法或不匹配的活动地址不生成链接 %j", value => {
    expect(lesson6BoardUrl(clazz, base, configured(value))).toBeNull()
  })

  it("保留四位学号的前导零，座号按 15 和 30 分列", () => {
    for (const code of ["0401", "0415"]) expect(lesson6BoardColumn(code)).toBe("「01–15」列")
    for (const code of ["0416", "0430"]) expect(lesson6BoardColumn(code)).toBe("「16–30」列")
    for (const code of ["0431", "0445"]) expect(lesson6BoardColumn(code)).toBe("「31 及以后」列")
    for (const code of ["", "0400", "abc"]) expect(lesson6BoardColumn(code)).toContain("自己座号")
  })
})
