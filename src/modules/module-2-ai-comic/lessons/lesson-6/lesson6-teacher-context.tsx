/**
 * 仅在本次教师会话保存课时 6 的文字和讲解位置。离开本课释放图片，重置或退出时卸载整个会话。
 */
/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, type ReactNode } from "react"
import type { TeachingSession } from "./lesson6-teaching"

function useMemory() {
  return useState<TeachingSession>()
}
const Memory = createContext<ReturnType<typeof useMemory> | null>(null)

export default function Lesson6TeacherMemory({ children }: { children: ReactNode }) {
  const value = useMemory()
  return <Memory.Provider value={value}>{children}</Memory.Provider>
}

export function useLesson6Teaching() {
  const state = useContext(Memory)
  if (!state) throw new Error("请先进入教师讲解模式。")
  return state
}
