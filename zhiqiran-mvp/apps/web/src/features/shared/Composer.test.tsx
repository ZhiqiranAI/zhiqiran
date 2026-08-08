// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Composer } from './Composer'

function renderComposer(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  render(
    <Composer
      placeholder="输入一道数学题，或上传题图后让我讲清楚思路、步骤、验证与图形关系。"
      loading={false}
      onSubmit={onSubmit}
    />,
  )
  return onSubmit
}

function uploadFile(file: File) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement
  fireEvent.change(input, { target: { files: [file] } })
}

afterEach(() => {
  cleanup()
})

describe('Composer 提交校验', () => {
  it('未上传图片且未输入文字时阻止提交并提示补充内容', async () => {
    const onSubmit = renderComposer()

    fireEvent.click(screen.getByRole('button', { name: /开始讲解/ }))

    expect(onSubmit).not.toHaveBeenCalled()
    expect((await screen.findByRole('alert')).textContent).toContain(
      '请先输入问题，或上传包含题目的图片后再提交。',
    )
  })

  it('输入文字后即可正常提交，提示自动清除', async () => {
    const onSubmit = renderComposer()

    fireEvent.click(screen.getByRole('button', { name: /开始讲解/ }))
    expect(await screen.findByRole('alert')).toBeTruthy()

    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: '讲解这道题 x^2 - 5x + 6 = 0' },
    })
    expect(screen.queryByRole('alert')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /开始讲解/ }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        question: '讲解这道题 x^2 - 5x + 6 = 0',
        imageDataUrls: [],
        options: { audience: 'student' },
      })
    })
  })

  it('已上传有效图片时允许文本为空，自动以图片题解意图提交', async () => {
    const onSubmit = renderComposer()
    const file = new File(['fake-image-bytes'], 'problem.png', { type: 'image/png' })

    uploadFile(file)
    await screen.findByAltText('上传预览')

    fireEvent.click(screen.getByRole('button', { name: /开始讲解/ }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    const payload = onSubmit.mock.calls[0][0]
    expect(payload.question).toBe('请识别图片中的题目，并生成完整的题解、步骤与验证。')
    expect(payload.imageDataUrls).toHaveLength(1)
    expect(payload.imageDataUrls[0]).toMatch(/^data:image\/png;base64,/)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('上传非图片文件时拒绝并提示', async () => {
    const onSubmit = renderComposer()
    const file = new File(['plain-text'], 'notes.txt', { type: 'text/plain' })

    uploadFile(file)

    expect((await screen.findByRole('alert')).textContent).toContain(
      '仅支持上传图片文件，请重新选择。',
    )
    expect(screen.queryByAltText('上传预览')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /开始讲解/ }))
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('图片与文字同时存在时携带两者提交', async () => {
    const onSubmit = renderComposer()
    const file = new File(['fake-image-bytes'], 'problem.png', { type: 'image/png' })

    uploadFile(file)
    await screen.findByAltText('上传预览')

    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: '只讲第三问' },
    })
    fireEvent.click(screen.getByRole('button', { name: /开始讲解/ }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    const payload = onSubmit.mock.calls[0][0]
    expect(payload.question).toBe('只讲第三问')
    expect(payload.imageDataUrls).toHaveLength(1)
  })
})
