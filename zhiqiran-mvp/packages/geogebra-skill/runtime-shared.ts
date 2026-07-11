export type GeoGebraParsedCommand = {
  line: number
  command: string
}

export function isCommentLine(line: string): boolean {
  return /^(#|\/\/)/.test(line.trim())
}

export function sanitizeGeoGebraIdentifier(name: string): string {
  const normalized = name
    .replace(/θ°/g, 'thetaDeg')
    .replace(/θ/g, 'theta')
    .replace(/α/g, 'alpha')
    .replace(/β/g, 'beta')
    .replace(/γ/g, 'gamma')
    .replace(/Δ/g, 'Delta')
    .replace(/δ/g, 'delta')
    .replace(/π/g, 'pi')
    .replace(/°/g, 'Deg')
    .replace(/[^A-Za-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')

  if (!normalized) {
    return 'obj'
  }

  return /^[A-Za-z_]/.test(normalized) ? normalized : `obj_${normalized}`
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildMappedLabelPattern(label: string) {
  return new RegExp(`(?<![A-Za-z0-9_])${escapeRegExp(label)}(?![A-Za-z0-9_])`, 'g')
}

export function normalizeGeoGebraFunctionAssignment(
  line: string,
  labelMap: Map<string, string>,
): string {
  const assignmentMatch = line.match(/^([^=]+?)\s*=\s*(.+)$/)
  if (!assignmentMatch) {
    return line
  }

  const originalLabel = assignmentMatch[1].trim()
  const expression = assignmentMatch[2].trim()
  const functionLabelMatch = originalLabel.match(/^([A-Za-z][A-Za-z0-9]*)_(x|y)$/)
  if (!functionLabelMatch) {
    return line
  }

  const [, baseLabel, axisVariable] = functionLabelMatch
  const safeBaseLabel = sanitizeGeoGebraIdentifier(baseLabel)
  const variablePattern = new RegExp(`\\b${axisVariable}\\b`)
  if (!variablePattern.test(expression)) {
    return line
  }

  labelMap.set(originalLabel, safeBaseLabel)
  return `${safeBaseLabel}(${axisVariable}) = ${expression}`
}

export function sanitizeGeoGebraScript(rawScript: string): string {
  const lines = rawScript
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !isCommentLine(line))

  const labelMap = new Map<string, string>()

  const safeLines = lines.map((line) => {
    const normalizedFunctionLine = normalizeGeoGebraFunctionAssignment(line, labelMap)
    const assignmentMatch = normalizedFunctionLine.match(/^([^=]+?)\s*=/)
    if (assignmentMatch) {
      const originalLabel = assignmentMatch[1].trim()
      if (!originalLabel.includes('(')) {
        const safeLabel = sanitizeGeoGebraIdentifier(originalLabel)
        if (safeLabel !== originalLabel) {
          labelMap.set(originalLabel, safeLabel)
        }
      }
    }

    return normalizedFunctionLine
  })

  const replaceMappedLabels = (line: string) => {
    let nextLine = line
    for (const [originalLabel, safeLabel] of labelMap.entries()) {
      nextLine = nextLine.replace(buildMappedLabelPattern(originalLabel), safeLabel)
    }
    return nextLine
  }

  return safeLines
    .map(replaceMappedLabels)
    .map((line) => line.replace(/(\d+(?:\.\d+)?)°/g, '$1'))
    .map((line) => line.replace(/\bSetThickness\(/g, 'SetLineThickness('))
    .map((line) => line.replace(/\bShowAxes\(/g, 'ShowAxis('))
    .map((line) =>
      line.replace(
        /\bSetColor\((.+?),\s*(-?\d+),\s*(-?\d+),\s*(-?\d+),\s*(-?\d+)\s*\)$/g,
        'SetColor($1, $2, $3, $4)',
      ),
    )
    .filter((line) => !/^(ShowAxis|ShowAxes|ShowGrid|SetViewingArea)\b/.test(line))
    .join('\n')
    .trim()
}

export function parseGeoGebraCommands(script: string): GeoGebraParsedCommand[] {
  return sanitizeGeoGebraScript(script)
    .split('\n')
    .map((line, index) => ({
      line: index + 1,
      command: line.trim(),
    }))
    .filter((item) => item.command && !isCommentLine(item.command))
}

export function extractAssignedLabel(command: string): string | null {
  const match = command.trim().match(/^([A-Za-z][A-Za-z0-9_]*)\s*=/)
  return match?.[1] ?? null
}

export function extractPrimaryReferencedLabel(command: string): string | null {
  const match = command.trim().match(/^[A-Za-z][A-Za-z0-9_]*\(\s*([A-Za-z][A-Za-z0-9_]*)\s*(?:,|\))/)
  return match?.[1] ?? null
}

export function extractRelevantLabel(command: string): string | null {
  return extractAssignedLabel(command) ?? extractPrimaryReferencedLabel(command)
}

export function extractReferencedLabels(command: string): string[] {
  const labels = new Set<string>()
  const primaryLabel = extractPrimaryReferencedLabel(command)
  if (primaryLabel) {
    labels.add(primaryLabel)
  }

  for (const match of command.matchAll(/\bElement\(\s*([A-Za-z][A-Za-z0-9_]*)\s*,/g)) {
    if (match[1]) {
      labels.add(match[1])
    }
  }

  return Array.from(labels)
}

export function isGeoGebraPresentationCommand(command: string): boolean {
  return /^(ShowAxis|ShowGrid|ShowLabel|SetLabelMode|SetColor|SetPointSize|SetLineThickness|SetLineStyle|SetFilling|SetFillOpacity|SetCaption|ZoomIn|ZoomOut|SetView)\b/.test(
    command.trim(),
  )
}

export function isGlobalPresentationCommand(command: string): boolean {
  return /^(ShowAxis|ShowGrid|ZoomIn|ZoomOut|SetView)\b/.test(command.trim())
}
