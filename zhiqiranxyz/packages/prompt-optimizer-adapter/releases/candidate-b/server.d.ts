/**
 * 导入导出接口定义
 *
 * 这个文件定义了导入导出相关的接口，避免循环依赖
 */
/**
 * 可导入导出的服务接口
 * 所有需要参与数据导入导出的服务都应该实现此接口
 */
interface IImportExportable {
    /**
     * 导出服务的所有数据
     * @returns 服务数据的JSON表示
     */
    exportData(): Promise<any>;
    /**
     * 导入数据到服务
     * @param data 要导入的数据
     */
    importData(data: any): Promise<void>;
    /**
     * 获取服务的数据类型标识
     * 用于在导入导出JSON中标识数据类型
     */
    getDataType(): Promise<string>;
    /**
     * 验证数据格式是否正确
     * @param data 要验证的数据
     * @returns 是否为有效格式
     */
    validateData(data: any): Promise<boolean>;
}

/**
 * 上下文相关类型定义
 *
 * 该模块定义了上下文持久化与变量管理的核心数据结构：
 * - ContextPackage: 单个上下文的完整数据包
 * - ContextStoreDoc: 单文档仓库的存储结构（包含所有上下文与当前选择）
 * - ContextRepo: 上下文仓库服务接口
 * - ContextBundle: 导入导出的数据包格式
 */

/**
 * 上下文模式
 * - system: 系统模式，保留完整的消息编辑能力
 * - user: 用户模式，聚焦于变量与工具管理
 */
type ContextMode = 'system' | 'user';

/**
 * 提示词记录类型
 */
type PromptRecordType = 'optimize' | 'userOptimize' | 'iterate' | 'test' | 'contextUserOptimize' | 'contextIterate' | 'imageOptimize' | 'contextImageOptimize' | 'imageIterate' | 'text2imageOptimize' | 'image2imageOptimize' | 'multiimageOptimize' | 'conversationMessageOptimize';
/**
 * 提示词记录接口
 */
interface PromptRecord {
    /** 记录ID */
    id: string;
    /** 原始提示词 */
    originalPrompt: string;
    /** 优化/迭代后的提示词 */
    optimizedPrompt: string;
    /** 记录类型 */
    type: PromptRecordType;
    /** 所属的提示词链ID */
    chainId: string;
    /** 在链中的版本号 */
    version: number;
    /** 前一个版本ID */
    previousId?: string;
    /** 时间戳 */
    timestamp: number;
    /** 使用的模型key */
    modelKey: string;
    /**
     * 使用的模型显示名称
     * 通过modelKey从modelManager中获取，用于UI展示
     * 不存储时使用modelKey作为后备显示
     */
    modelName?: string;
    /** 使用的提示词ID */
    templateId: string;
    /** 迭代时的修改说明 */
    iterationNote?: string;
    /** 元数据 */
    metadata?: {
        optimizationMode?: OptimizationMode;
        messageId?: string;
        messageRole?: string;
        conversationSnapshot?: Array<{
            id: string;
            role: string;
            content: string;
            originalContent?: string;
            chainId?: string;
            appliedVersion?: number;
        }>;
        [key: string]: any;
    };
}
/**
 * 历史记录链类型
 */
interface PromptRecordChain {
    chainId: string;
    rootRecord: PromptRecord;
    currentRecord: PromptRecord;
    versions: PromptRecord[];
}

/**
 * 历史记录管理器接口
 */
interface IHistoryManager extends IImportExportable {
    /** 添加记录 */
    addRecord(record: PromptRecord): Promise<void>;
    /** 获取所有记录 */
    getRecords(): Promise<PromptRecord[]>;
    /** 获取指定记录 */
    getRecord(id: string): Promise<PromptRecord>;
    /** 删除记录 */
    deleteRecord(id: string): Promise<void>;
    /** 获取迭代链 */
    getIterationChain(recordId: string): Promise<PromptRecord[]>;
    /** 清除所有记录 */
    clearHistory(): Promise<void>;
    /** 获取所有记录链 */
    getAllChains(): Promise<PromptRecordChain[]>;
    /** 获取指定链 */
    getChain(chainId: string): Promise<PromptRecordChain>;
    /** 创建一个新的记录链 */
    createNewChain(params: Omit<PromptRecord, 'chainId' | 'version' | 'previousId'>): Promise<PromptRecordChain>;
    /** 向现有链中添加一次迭代 */
    addIteration(params: {
        chainId: string;
        originalPrompt: string;
        optimizedPrompt: string;
        modelKey: string;
        templateId: string;
        iterationNote?: string;
        metadata?: Record<string, any>;
    }): Promise<PromptRecordChain>;
    /** 删除指定ID的记录链 */
    deleteChain(chainId: string): Promise<void>;
}

type UnifiedParameterValueType = 'string' | 'number' | 'integer' | 'boolean';
/**
 * 统一参数定义
 */
interface UnifiedParameterDefinition {
    /** SDK 参数名称（必填，唯一） */
    name: string;
    /** i18n 标签键 */
    labelKey?: string;
    /** i18n 描述键 */
    descriptionKey?: string;
    /** 兼容字段：直接提供的描述 */
    description?: string;
    /** 参数值类型 */
    type: UnifiedParameterValueType;
    /** 默认值（可为空，未定义时不下发） */
    defaultValue?: unknown;
    /** 兼容字段：旧版默认值字段 */
    default?: unknown;
    /** 数值最小值 */
    minValue?: number;
    /** 数值最大值 */
    maxValue?: number;
    /** 兼容字段：旧版最小/最大值 */
    min?: number;
    max?: number;
    /** 数值步长 */
    step?: number;
    /** 枚举值列表 */
    allowedValues?: string[];
    /** 枚举值的 i18n 标签键数组 */
    allowedValueLabelKeys?: string[];
    /** 文本单位，如 px、steps */
    unit?: string;
    /** 单位 i18n 键 */
    unitKey?: string;
    /** 是否必填 */
    required?: boolean;
    /** 额外标签，例如 ['safety', 'beta'] */
    tags?: string[];
    /**
     * 默认是否允许发送空字符串
     * - true: 空字符串视为有效值
     * - false/未定义: 空字符串按空值处理
     */
    sendEmptyString?: boolean;
}

/**
 * 共享类型定义
 * 文本模型和图像模型服务的通用类型
 */
/**
 * 连接参数的类型安全定义
 * 用于定义 Provider 所需的连接配置结构
 */
interface ConnectionSchema {
    /** 必需字段，如 ['apiKey'] */
    required: string[];
    /** 可选字段，如 ['baseURL', 'timeout', 'region'] */
    optional: string[];
    /** 字段类型约束 */
    fieldTypes: Record<string, 'string' | 'number' | 'boolean'>;
}
interface RegionalEndpoint {
    readonly region: string;
    readonly openaiBaseURL?: string;
    readonly anthropicBaseURL?: string;
    readonly docsRoot?: string;
}
/**
 * 基础 Provider 接口
 * 定义所有服务提供商的共同属性
 */
interface BaseProvider {
    /** Provider 唯一标识，如 'openai', 'gemini' */
    readonly id: string;
    /** 显示名称，如 'OpenAI', 'Google Gemini' */
    readonly name: string;
    /** 描述信息 */
    readonly description?: string;
    /**
     * 浏览器环境是否会被 CORS 限制（无法直接请求该 API）。
     * - true: Web 端可能因 CORS 被浏览器拦截，建议使用 Desktop 或自行配置代理
     * - false/undefined: 未标记为 CORS 限制（不代表一定可用，仍可能受网络/鉴权等影响）
     */
    readonly corsRestricted?: boolean;
    /** 是否必须提供 API Key */
    readonly requiresApiKey: boolean;
    /** 默认 API 地址 */
    readonly defaultBaseURL: string;
    /** Optional region-specific API and documentation endpoints. */
    readonly regionalEndpoints?: readonly RegionalEndpoint[];
    /** 是否支持动态获取模型列表 */
    readonly supportsDynamicModels: boolean;
    /** 连接参数结构定义 */
    readonly connectionSchema?: ConnectionSchema;
    /** API Key 获取页面 URL（可选）*/
    readonly apiKeyUrl?: string;
}

/**
 * 文本模型服务提供商元数据
 * 扩展 BaseProvider，添加文本模型特有的属性（目前无额外属性）
 */
interface TextProvider extends BaseProvider {
}
/**
 * 文本模型元数据
 */
interface TextModel {
    readonly id: string;
    readonly name: string;
    readonly description?: string;
    readonly providerId: string;
    readonly capabilities: {
        supportsTools: boolean;
        supportsReasoning?: boolean;
        maxContextLength?: number;
    };
    readonly parameterDefinitions: readonly ParameterDefinition[];
    readonly defaultParameterValues?: Record<string, unknown>;
}
/**
 * 模型参数定义
 */
type ParameterDefinition = UnifiedParameterDefinition;
/**
 * 新架构的文本模型配置
 */
interface TextModelConfig {
    id: string;
    name: string;
    enabled: boolean;
    activationState?: {
        userConfigured?: boolean;
        autoEnabledBy?: string;
    };
    /**
     * Authoritative provider identity. Legacy configs may omit this and infer it
     * from providerMeta/modelMeta during manager normalization.
     */
    providerId?: string;
    /**
     * Authoritative model identity. Legacy configs may omit this and infer it
     * from modelMeta during manager normalization.
     */
    modelId?: string;
    providerMeta: TextProvider;
    modelMeta: TextModel;
    connectionConfig: {
        apiKey?: string;
        baseURL?: string;
        [key: string]: any;
    };
    paramOverrides?: Record<string, unknown>;
    /**
     * @deprecated 已废弃，将在 v3.0 移除
     * 旧版本的自定义参数字段，现已合并到 paramOverrides
     * 仅用于向后兼容读取旧数据，新代码不应使用此字段
     */
    customParamOverrides?: Record<string, unknown>;
}
interface ModelConfig {
    name: string;
    baseURL: string;
    apiKey?: string;
    models?: string[];
    defaultModel: string;
    enabled: boolean;
    provider: 'deepseek' | 'gemini' | 'custom' | 'zhipu' | string;
    llmParams?: Record<string, any>;
}
interface IModelManager extends IImportExportable {
    ensureInitialized(): Promise<void>;
    isInitialized(): Promise<boolean>;
    getAllModels(): Promise<TextModelConfig[]>;
    getModel(key: string): Promise<TextModelConfig | undefined>;
    addModel(key: string, config: TextModelConfig): Promise<void>;
    updateModel(key: string, config: Partial<TextModelConfig>): Promise<void>;
    deleteModel(key: string): Promise<void>;
    enableModel(key: string): Promise<void>;
    disableModel(key: string): Promise<void>;
    getEnabledModels(): Promise<TextModelConfig[]>;
}

/**
 * 工具调用相关类型
 */
interface ToolCall$1 {
    id: string;
    type: 'function';
    function: {
        name: string;
        arguments: string;
    };
}
interface FunctionDefinition$1 {
    name: string;
    description?: string;
    parameters?: object;
}
interface ToolDefinition$1 {
    type: 'function';
    function: FunctionDefinition$1;
}
/**
 * 消息角色类型
 */
type MessageRole = 'system' | 'user' | 'assistant' | 'tool';
/**
 * 消息类型
 */
interface Message {
    role: MessageRole;
    content: string;
    name?: string;
    tool_calls?: ToolCall$1[];
    tool_call_id?: string;
}
interface ImageUnderstandingImageInput {
    b64: string;
    mimeType?: string;
}
interface ImageUnderstandingRequest {
    systemPrompt?: string;
    userPrompt: string;
    images: ImageUnderstandingImageInput[];
    paramOverrides?: Record<string, unknown>;
    responseMimeType?: string;
}
/**
 * LLM响应结构
 */
interface LLMResponse {
    content: string;
    reasoning?: string;
    toolCalls?: ToolCall$1[];
    metadata?: {
        model?: string;
        tokens?: number;
        finishReason?: string;
    };
}
/**
 * 流式响应处理器
 * 支持传统格式和结构化格式
 */
interface StreamHandlers {
    /** Cancels the active provider request, including while awaiting the next chunk. */
    signal?: AbortSignal;
    /** Desktop transport handshake. Not serialized as part of a model request. */
    onStart?: (streamId: string) => void;
    onToken: (token: string) => void;
    onReasoningToken?: (token: string) => void;
    onToolCall?: (toolCall: ToolCall$1) => void;
    onComplete: (response?: LLMResponse) => void | Promise<void>;
    onError: (error: Error) => void;
}
/**
 * 用于下拉选择组件的模型选项格式
 */
interface ModelOption {
    value: string;
    label: string;
}
/**
 * LLM服务接口
 */
interface ILLMService {
    /**
     * 发送消息（传统格式，返回合并的字符串）
     * @deprecated 建议使用 sendMessageStructured 获得更好的语义支持
     * @throws {RequestConfigError} 当参数无效时
     * @throws {APIError} 当请求失败时
     */
    sendMessage(messages: Message[], provider: string): Promise<string>;
    /**
     * 发送消息（结构化格式）
     * @throws {RequestConfigError} 当参数无效时
     * @throws {APIError} 当请求失败时
     */
    sendMessageStructured(messages: Message[], provider: string): Promise<LLMResponse>;
    /**
     * 发送流式消息（支持结构化和传统格式）
     * @throws {RequestConfigError} 当参数无效时
     * @throws {APIError} 当请求失败时
     */
    sendMessageStream(messages: Message[], provider: string, callbacks: StreamHandlers): Promise<void>;
    /**
     * 发送支持工具调用的流式消息（🆕 新增功能）
     * @throws {RequestConfigError} 当参数无效时
     * @throws {APIError} 当请求失败时
     */
    sendMessageStreamWithTools(messages: Message[], provider: string, tools: ToolDefinition$1[], callbacks: StreamHandlers): Promise<void>;
    /**
     * 测试连接
     */
    testConnection(provider: string): Promise<void>;
    /**
     * 获取模型列表，以下拉选项格式返回
     * @param provider 提供商标识
     * @param customConfig 自定义配置（可选）
     * @throws {RequestConfigError} 当参数无效时
     * @throws {APIError} 当请求失败时
     */
    fetchModelList(provider: string, customConfig?: Partial<ModelConfig>): Promise<ModelOption[]>;
}

interface ImageInputRef {
    b64: string;
    mimeType?: string;
}

/**
 * 工具调用相关类型
 */
interface ToolCall {
    id: string;
    type: "function";
    function: {
        name: string;
        arguments: string;
    };
}
interface FunctionDefinition {
    name: string;
    description?: string;
    parameters?: object;
}
interface ToolDefinition {
    type: "function";
    function: FunctionDefinition;
}
/**
 * 统一的消息结构
 */
interface ConversationMessage {
    /**
     * 消息唯一标识符（使用 uuidv4 生成）
     * 用于建立稳定的消息-优化历史映射关系，不受数组操作影响
     */
    id?: string;
    role: "system" | "user" | "assistant" | "tool";
    content: string;
    /**
     * 原始内容（首次创建时保存，用于 v0 版本恢复）
     * 该字段创建后永不改变，即使消息被多次优化修改
     */
    originalContent?: string;
    /**
     * 函数调用名称（assistant消息）
     */
    name?: string;
    /**
     * 函数调用列表（assistant消息）
     */
    tool_calls?: ToolCall[];
    /**
     * 工具调用ID（tool消息）
     */
    tool_call_id?: string;
}
/**
 * 优化模式枚举
 * 用于区分不同的提示词优化类型
 */
type OptimizationMode = "system" | "user";
/**
 * 优化请求接口
 */
interface OptimizationRequest {
    optimizationMode: OptimizationMode;
    targetPrompt: string;
    templateId?: string;
    modelKey: string;
    inputImages?: ImageInputRef[];
    contextMode?: ContextMode;
    advancedContext?: {
        variables?: Record<string, string>;
        messages?: ConversationMessage[];
        tools?: ToolDefinition[];
    };
}
/**
 * 消息优化请求接口（多轮对话模式专用）
 * 用于优化会话中的单条消息内容
 */
interface MessageOptimizationRequest {
    /** 选中的消息ID（必选） */
    selectedMessageId: string;
    /** 完整的会话消息列表（必选，包含选中的消息） */
    messages: ConversationMessage[];
    /** 模型Key */
    modelKey: string;
    /** 优化模板ID（可选，默认使用 context-message-optimize） */
    templateId?: string;
    /** 上下文模式（用于变量替换策略） */
    contextMode?: ContextMode;
    /** 自定义变量 */
    variables?: Record<string, string>;
    /** 工具定义 */
    tools?: ToolDefinition[];
}
/**
 * 自定义会话测试请求（与OptimizationRequest保持一致）
 */
interface CustomConversationRequest {
    modelKey: string;
    messages: ConversationMessage[];
    variables: Record<string, string>;
    tools?: ToolDefinition[];
    contextMode?: ContextMode;
}
/**
 * 提示词服务接口
 */
interface IPromptService {
    /** 优化提示词 - 支持提示词类型和增强功能 */
    optimizePrompt(request: OptimizationRequest): Promise<string>;
    /** 优化单条消息 - 多轮对话模式专用 */
    optimizeMessage(request: MessageOptimizationRequest): Promise<string>;
    /** 迭代优化提示词 */
    iteratePrompt(originalPrompt: string, lastOptimizedPrompt: string, iterateInput: string, modelKey: string, templateId?: string, contextData?: {
        messages?: ConversationMessage[];
        selectedMessageId?: string;
        variables?: Record<string, string>;
        tools?: ToolDefinition[];
    }): Promise<string>;
    /** 测试提示词 - 支持可选系统提示词 */
    testPrompt(systemPrompt: string, userPrompt: string, modelKey: string, inputImages?: ImageInputRef[]): Promise<string>;
    /** 获取历史记录 */
    getHistory(): Promise<PromptRecord[]>;
    /** 获取迭代链 */
    getIterationChain(recordId: string): Promise<PromptRecord[]>;
    /** 优化提示词（流式）- 支持提示词类型和增强功能 */
    optimizePromptStream(request: OptimizationRequest, callbacks: StreamHandlers): Promise<void>;
    /** 优化单条消息（流式）- 多轮对话模式专用 */
    optimizeMessageStream(request: MessageOptimizationRequest, callbacks: StreamHandlers): Promise<void>;
    /** 迭代优化提示词（流式） */
    iteratePromptStream(originalPrompt: string, lastOptimizedPrompt: string, iterateInput: string, modelKey: string, handlers: StreamHandlers, templateId: string, contextData?: {
        messages?: ConversationMessage[];
        selectedMessageId?: string;
        variables?: Record<string, string>;
        tools?: ToolDefinition[];
    }): Promise<void>;
    /** 测试提示词（流式）- 支持可选系统提示词 */
    testPromptStream(systemPrompt: string, userPrompt: string, modelKey: string, callbacks: StreamHandlers, inputImages?: ImageInputRef[]): Promise<void>;
    /** 自定义会话测试（流式）- 高级模式功能 */
    testCustomConversationStream(request: CustomConversationRequest, callbacks: StreamHandlers): Promise<void>;
}

/** One read and a single-use cleanup bound to the exact stored representation. */
interface PreferenceReadSnapshot<T> {
    readonly result: {
        ok: true;
        value: T;
    } | {
        ok: false;
        error: unknown;
    };
    /** Removes only the value read above. A changed or already consumed snapshot returns false. */
    removeIfUnchanged(): Promise<boolean>;
}
interface IPreferenceService extends IImportExportable {
    get<T>(key: string, defaultValue: T): Promise<T>;
    set<T>(key: string, value: T): Promise<void>;
    delete(key: string): Promise<void>;
    keys(): Promise<string[]>;
    clear(): Promise<void>;
    /** Available only when backed by a genuinely atomic storage operation. null removes the key. */
    compareAndSet?<T>(key: string, expected: unknown, value: T | null): Promise<boolean>;
    /** Atomic storage only. IO failures throw; decoding failures are returned in result. */
    readSnapshot?<T>(key: string, defaultValue: T): Promise<PreferenceReadSnapshot<T>>;
    /**
     * 获取所有偏好设置
     * @returns 包含所有偏好设置的键值对对象
     */
    getAll(): Promise<Record<string, string>>;
}

/**
 * Supported built-in template languages
 */
type BuiltinTemplateLanguage = 'zh-CN' | 'en-US';
/**
 * Template language service interface
 */
interface ITemplateLanguageService {
    initialize(): Promise<void>;
    getCurrentLanguage(): Promise<BuiltinTemplateLanguage>;
    setLanguage(language: BuiltinTemplateLanguage): Promise<void>;
    toggleLanguage(): Promise<BuiltinTemplateLanguage>;
    isValidLanguage(language: string): Promise<boolean>;
    getSupportedLanguages(): Promise<BuiltinTemplateLanguage[]>;
    getLanguageDisplayName(language: BuiltinTemplateLanguage): string;
    isInitialized(): boolean;
}
/**
 * Simplified built-in template language service
 */
declare class TemplateLanguageService implements ITemplateLanguageService {
    private readonly SUPPORTED_LANGUAGES;
    private readonly DEFAULT_LANGUAGE;
    private currentLanguage;
    private preferenceService;
    private initialized;
    constructor(preferenceService: IPreferenceService);
    /**
     * Initialize the service
     */
    initialize(): Promise<void>;
    /**
     * Get current language
     */
    getCurrentLanguage(): Promise<BuiltinTemplateLanguage>;
    /**
     * Set language
     */
    setLanguage(language: BuiltinTemplateLanguage): Promise<void>;
    /**
     * Toggle between Chinese and English
     */
    toggleLanguage(): Promise<BuiltinTemplateLanguage>;
    /**
     * Check if language is valid
     */
    isValidLanguage(language: string): Promise<boolean>;
    /**
     * Get supported languages list
     */
    getSupportedLanguages(): Promise<BuiltinTemplateLanguage[]>;
    /**
     * Get display name for a language
     */
    getLanguageDisplayName(language: BuiltinTemplateLanguage): string;
    /**
     * Check if initialized
     */
    isInitialized(): boolean;
}

/**
 * 提示词元数据
 */
interface TemplateMetadata {
    version: string;
    lastModified: number;
    author?: string;
    description?: string;
    templateType: 'optimize' | 'userOptimize' | 'text2imageOptimize' | 'image2imageOptimize' | 'multiimageOptimize' | 'imageIterate' | 'iterate' | 'conversationMessageOptimize' | 'contextUserOptimize' | 'contextIterate' | 'contextSystemOptimize' | 'evaluation' | 'variable-extraction' | 'variable-value-generation' | 'image-prompt-composition' | 'image-prompt-migration';
    language?: 'zh' | 'en';
    [key: string]: any;
}
/**
 * 消息模板定义
 */
interface MessageTemplate {
    role: 'system' | 'user' | 'assistant' | 'tool';
    content: string;
    name?: string;
    tool_calls?: ToolCall[];
    tool_call_id?: string;
}
/**
 * 提示词定义
 */
interface Template {
    id: string;
    name: string;
    content: string | MessageTemplate[];
    metadata: TemplateMetadata;
    isBuiltin?: boolean;
}
type TemplateType = TemplateMetadata['templateType'];
/**
 * 提示词管理器接口
 */
interface ITemplateManager extends IImportExportable {
    /**
     * Get a template by ID
     */
    getTemplate(id: string): Promise<Template>;
    /**
     * Save a template
     */
    saveTemplate(template: Template): Promise<void>;
    /**
     * Delete a template
     */
    deleteTemplate(id: string): Promise<void>;
    /**
     * List all templates
     */
    listTemplates(): Promise<Template[]>;
    /**
     * Export a template as JSON string
     */
    exportTemplate(id: string): Promise<string>;
    /**
     * Import a template from JSON string
     */
    importTemplate(jsonString: string): Promise<void>;
    /**
     * List templates by type
     */
    listTemplatesByType(type: TemplateType): Promise<Template[]>;
    /**
     * Change built-in template language
     */
    changeBuiltinTemplateLanguage(language: BuiltinTemplateLanguage): Promise<void>;
    /**
     * Get current built-in template language
     */
    getCurrentBuiltinTemplateLanguage(): Promise<BuiltinTemplateLanguage>;
    /**
     * Get supported built-in template languages
     */
    getSupportedBuiltinTemplateLanguages(): Promise<BuiltinTemplateLanguage[]>;
}

interface ImageUnderstandingExecutionRequest extends ImageUnderstandingRequest {
    modelConfig: TextModelConfig;
}
interface IImageUnderstandingService {
    understand(request: ImageUnderstandingExecutionRequest): Promise<LLMResponse>;
    understandStream(request: ImageUnderstandingExecutionRequest, callbacks: StreamHandlers): Promise<void>;
}

/**
 * 提示词服务实现
 */
declare class PromptService implements IPromptService {
    private modelManager;
    private llmService;
    private templateManager;
    private historyManager;
    private imageUnderstandingService?;
    constructor(modelManager: IModelManager, llmService: ILLMService, templateManager: ITemplateManager, historyManager: IHistoryManager, imageUnderstandingService?: IImageUnderstandingService | undefined);
    /**
     * 检查依赖服务是否已初始化
     */
    private checkDependencies;
    /**
     * 验证输入参数
     */
    private validateInput;
    /**
     * 验证LLM响应
     */
    private validateResponse;
    /**
     * 验证消息优化请求参数
     */
    private validateMessageOptimizationRequest;
    /**
     * 优化提示词 - 支持提示词类型和增强功能
     */
    optimizePrompt(request: OptimizationRequest): Promise<string>;
    /**
     * 优化单条消息 - 多轮对话模式专用
     */
    optimizeMessage(request: MessageOptimizationRequest): Promise<string>;
    /**
     * 迭代优化提示词
     */
    iteratePrompt(originalPrompt: string, lastOptimizedPrompt: string, iterateInput: string, modelKey: string, templateId?: string, contextData?: {
        messages?: ConversationMessage[];
        selectedMessageId?: string;
        variables?: Record<string, string>;
        tools?: ToolDefinition[];
    }): Promise<string>;
    /**
     * 测试提示词 - 支持可选系统提示词
     */
    testPrompt(systemPrompt: string, userPrompt: string, modelKey: string, inputImages?: ImageInputRef[]): Promise<string>;
    /**
     * 获取历史记录
     */
    getHistory(): Promise<PromptRecord[]>;
    /**
     * 获取迭代链
     */
    getIterationChain(recordId: string): Promise<PromptRecord[]>;
    /**
     * 测试提示词（流式）- 支持可选系统提示词
     */
    testPromptStream(systemPrompt: string, userPrompt: string, modelKey: string, callbacks: StreamHandlers, inputImages?: ImageInputRef[]): Promise<void>;
    /**
     * 优化提示词（流式）- 支持提示词类型和增强功能
     */
    optimizePromptStream(request: OptimizationRequest, callbacks: StreamHandlers): Promise<void>;
    /**
     * 优化单条消息（流式）- 多轮对话模式专用
     */
    optimizeMessageStream(request: MessageOptimizationRequest, callbacks: StreamHandlers): Promise<void>;
    /**
     * 迭代优化提示词（流式）
     */
    iteratePromptStream(originalPrompt: string, lastOptimizedPrompt: string, iterateInput: string, modelKey: string, handlers: StreamHandlers, templateId: string, contextData?: {
        messages?: ConversationMessage[];
        selectedMessageId?: string;
        variables?: Record<string, string>;
        tools?: ToolDefinition[];
    }): Promise<void>;
    /**
     * 验证优化请求参数
     */
    private validateOptimizationRequest;
    private hasInputImages;
    private hasTestInputImages;
    private getSafeTestErrorMessage;
    private requireImageUnderstandingService;
    private buildInputImagesManifest;
    private resolveOptimizationMessages;
    private splitMultimodalMessages;
    /**
     * 获取默认模板ID
     */
    private getDefaultTemplateId;
    /**
     * 自定义会话测试（流式）- 高级模式功能
     */
    testCustomConversationStream(request: CustomConversationRequest, callbacks: StreamHandlers): Promise<void>;
}

/**
 * 创建PromptService实例
 * @param modelManager 模型管理器实例
 * @param llmService LLM服务实例
 * @param templateManager 模板管理器实例
 * @param historyManager 历史管理器实例
 * @returns PromptService实例
 */
declare function createPromptService(modelManager: IModelManager, llmService: ILLMService, templateManager: ITemplateManager, historyManager: IHistoryManager, imageUnderstandingService?: IImageUnderstandingService): PromptService;

/**
 * 模板变量上下文
 */
interface TemplateContext {
    originalPrompt?: string;
    iterateInput?: string;
    lastOptimizedPrompt?: string;
    optimizationMode?: OptimizationMode;
    contextMode?: ContextMode;
    customVariables?: Record<string, string>;
    tools?: ToolDefinition[];
    conversationContext?: string;
    toolsContext?: string;
    messageRole?: string;
    conversationMessages?: any[];
    selectedMessage?: any;
    [key: string]: any;
}
/**
 * Simplified template processor with organized methods
 */
declare class TemplateProcessor {
    /**
     * Process template and return message array
     */
    static processTemplate(template: Template, context: TemplateContext): Message[];
    /**
     * Validate template content
     */
    private static validateTemplate;
    /**
     * Build messages from template
     */
    private static buildMessages;
    /**
     * Check if template is simple type
     */
    static isSimpleTemplate(template: Template): boolean;
    /**
     * 创建扩展的模板上下文
     * 合并基础上下文和高级上下文（自定义变量）
     */
    static createExtendedContext(baseContext: TemplateContext, customVariables?: Record<string, string>, conversationMessages?: ConversationMessage[]): TemplateContext;
    private static createRenderContext;
    private static createBuiltInHelpers;
    /**
     * 处理会话消息：将消息数组转换为文本
     * 用于优化阶段将会话上下文注入到模板中
     */
    static formatConversationAsText(messages: ConversationMessage[]): string;
    /**
     * 替换会话消息中的变量
     * 用于测试阶段实际替换变量
     */
    static processConversationMessages(messages: ConversationMessage[], variables: Record<string, string>): Message[];
    /**
     * 格式化工具信息为文本
     * 用于优化阶段将工具上下文注入到模板中，帮助LLM理解可用工具
     */
    static formatToolsAsText(tools: ToolDefinition[]): string;
}

interface IStorageProvider {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
    clearAll(): Promise<void>;
    /** Atomic across every connection to the same backing store. Never emulate with get/set. */
    compareAndSetItem?(key: string, expected: string | null, value: string | null): Promise<boolean>;
    updateData<T>(key: string, modifier: (currentValue: T | null) => T): Promise<void>;
    batchUpdate(operations: Array<{
        key: string;
        operation: 'set' | 'remove';
        value?: string;
    }>): Promise<void>;
    getCapabilities?(): {
        supportsAtomic: boolean;
        supportsBatch: boolean;
        maxStorageSize?: number;
    };
}

/**
 * 提示词管理器实现
 */
declare class TemplateManager implements ITemplateManager {
    private storageProvider;
    private languageService;
    private readonly staticLoader;
    constructor(storageProvider: IStorageProvider, languageService: ITemplateLanguageService);
    private validateTemplateSchema;
    /**
     * Validates template ID
     * @param id Template ID
     */
    private validateTemplateId;
    /**
     * Gets a template by ID
     * @param id Template ID
     * @returns Template or null if not found
     */
    getTemplate(id: string | null | undefined): Promise<Template>;
    /**
     * Saves a template
     * @param template Template to save
     */
    saveTemplate(template: Template): Promise<void>;
    /**
     * Deletes a template
     * @param id Template ID
     */
    deleteTemplate(id: string): Promise<void>;
    /**
     * Lists all templates
     * @returns Array of templates
     */
    listTemplates(): Promise<Template[]>;
    /**
     * Exports a template as a JSON string
     * @param id Template ID
     * @returns Template as JSON string
     */
    exportTemplate(id: string): Promise<string>;
    /**
     * Imports a template from a JSON string
     * @param jsonString Template as JSON string
     * @returns Promise<void>
     */
    importTemplate(jsonString: string): Promise<void>;
    /**
     * Get built-in templates based on current language setting
     */
    private getBuiltinTemplates;
    /**
     * Load user templates from storage
     */
    private getUserTemplates;
    /**
     * Saves user templates to storage
     */
    private persistUserTemplates;
    /**
     * Get template set for the specified language
     * This method provides better extensibility for adding new languages
     */
    private getTemplateSet;
    /**
     * List templates by type
     */
    listTemplatesByType(type: TemplateType): Promise<Template[]>;
    /**
     * Change built-in template language
     */
    changeBuiltinTemplateLanguage(language: BuiltinTemplateLanguage): Promise<void>;
    /**
     * Get current built-in template language
     */
    getCurrentBuiltinTemplateLanguage(): Promise<BuiltinTemplateLanguage>;
    /**
     * Get supported built-in template languages
     */
    getSupportedBuiltinTemplateLanguages(): Promise<BuiltinTemplateLanguage[]>;
    /**
     * 导出所有用户模板
     */
    exportData(): Promise<Template[]>;
    /**
     * Normalize and validate a template from imported data.
     */
    private normalizeImportedTemplate;
    /**
     * 导入用户模板
     */
    importData(data: any): Promise<void>;
    /**
     * 获取数据类型标识
     */
    getDataType(): Promise<string>;
    /**
     * 验证模板数据格式
     */
    validateData(data: any): Promise<boolean>;
    /**
     * 验证单个模板配置
     */
    private validateSingleTemplate;
}

/**
 * 内存存储提供者
 * 用于 Node.js 环境（如 Electron 主进程）和测试环境
 * 数据仅存储在内存中，应用重启后会丢失
 */
declare class MemoryStorageProvider implements IStorageProvider {
    private storage;
    compareAndSetItem(key: string, expected: string | null, value: string | null): Promise<boolean>;
    /**
     * 获取存储项
     * @param key 存储键
     * @returns 存储值或null
     */
    getItem(key: string): Promise<string | null>;
    /**
     * 设置存储项
     * @param key 存储键
     * @param value 存储值
     */
    setItem(key: string, value: string): Promise<void>;
    /**
     * 删除存储项
     * @param key 存储键
     */
    removeItem(key: string): Promise<void>;
    /**
     * 清空所有存储项
     */
    clearAll(): Promise<void>;
    /**
     * 更新数据
     * @param key 存储键
     * @param modifier 修改函数
     */
    updateData<T>(key: string, modifier: (currentValue: T | null) => T): Promise<void>;
    /**
     * 批量更新
     * @param operations 操作数组
     */
    batchUpdate(operations: Array<{
        key: string;
        operation: 'set' | 'remove';
        value?: string;
    }>): Promise<void>;
    /**
     * 获取存储能力
     * @returns 存储能力信息
     */
    getCapabilities(): {
        supportsAtomic: boolean;
        supportsBatch: boolean;
        maxStorageSize: undefined;
    };
    /**
     * 获取存储项数量
     * @returns 存储项数量
     */
    get size(): number;
    /**
     * 检查是否包含指定键
     * @param key 存储键
     * @returns 是否包含该键
     */
    has(key: string): boolean;
    /**
     * 获取所有存储键
     * @returns 所有键的数组
     */
    getAllKeys(): string[];
}

/**
 * 默认模板统一导入
 *
 * 🎯 极简设计：模板自身包含完整信息，无需额外配置
 */
declare const ALL_TEMPLATES: {
    general_optimize: Template;
    general_optimize_en: Template;
    output_format_optimize: Template;
    output_format_optimize_en: Template;
    analytical_optimize: Template;
    analytical_optimize_en: Template;
    soul_openclaw_compose: Template;
    soul_openclaw_compose_en: Template;
    soul_hermes_compose: Template;
    soul_hermes_compose_en: Template;
    context_iterate: Template;
    context_iterate_en: Template;
    context_message_optimize: Template;
    context_message_optimize_en: Template;
    context_analytical_optimize: Template;
    context_analytical_optimize_en: Template;
    context_output_format_optimize: Template;
    context_output_format_optimize_en: Template;
    context_user_prompt_basic: Template;
    context_user_prompt_basic_en: Template;
    context_user_prompt_professional_ctx: Template;
    context_user_prompt_professional_ctx_en: Template;
    context_user_prompt_planning_ctx: Template;
    context_user_prompt_planning_ctx_en: Template;
    user_prompt_professional: Template;
    user_prompt_professional_en: Template;
    iterate: Template;
    iterate_en: Template;
    soul_iterate: Template;
    soul_iterate_en: Template;
    user_prompt_basic: Template;
    user_prompt_basic_en: Template;
    user_prompt_planning: Template;
    user_prompt_planning_en: Template;
    image_general_optimize: Template;
    image_general_optimize_en: Template;
    image_chinese_optimize: Template;
    image_chinese_optimize_en: Template;
    image_photography_optimize: Template;
    image_photography_optimize_en: Template;
    image_creative_text2image: Template;
    image_creative_text2image_en: Template;
    image_json_structured_optimize: Template;
    image_json_structured_optimize_en: Template;
    image2image_optimize: Template;
    image2image_optimize_en: Template;
    image2image_design_text_edit_optimize: Template;
    image2image_design_text_edit_optimize_en: Template;
    image2image_json_structured_optimize: Template;
    image2image_json_structured_optimize_en: Template;
    multiimage_optimize: Template;
    multiimage_optimize_en: Template;
    image_iterate_general: Template;
    image_iterate_general_en: Template;
    evaluation_basic_system_result: Template;
    evaluation_basic_system_result_en: Template;
    evaluation_basic_system_compare: Template;
    evaluation_basic_system_compare_en: Template;
    evaluation_basic_user_result: Template;
    evaluation_basic_user_result_en: Template;
    evaluation_basic_user_compare: Template;
    evaluation_basic_user_compare_en: Template;
    evaluation_pro_system_result: Template;
    evaluation_pro_system_result_en: Template;
    evaluation_pro_system_compare: Template;
    evaluation_pro_system_compare_en: Template;
    evaluation_pro_user_result: Template;
    evaluation_pro_user_result_en: Template;
    evaluation_pro_user_compare: Template;
    evaluation_pro_user_compare_en: Template;
    evaluation_basic_system_prompt_only: Template;
    evaluation_basic_system_prompt_only_en: Template;
    evaluation_basic_system_prompt_iterate: Template;
    evaluation_basic_system_prompt_iterate_en: Template;
    evaluation_basic_user_prompt_only: Template;
    evaluation_basic_user_prompt_only_en: Template;
    evaluation_basic_user_prompt_iterate: Template;
    evaluation_basic_user_prompt_iterate_en: Template;
    evaluation_pro_system_prompt_only: Template;
    evaluation_pro_system_prompt_only_en: Template;
    evaluation_pro_system_prompt_iterate: Template;
    evaluation_pro_system_prompt_iterate_en: Template;
    evaluation_pro_user_prompt_only: Template;
    evaluation_pro_user_prompt_only_en: Template;
    evaluation_pro_user_prompt_iterate: Template;
    evaluation_pro_user_prompt_iterate_en: Template;
    evaluation_image_text2image_prompt_only: Template;
    evaluation_image_text2image_prompt_only_en: Template;
    evaluation_image_text2image_prompt_iterate: Template;
    evaluation_image_text2image_prompt_iterate_en: Template;
    evaluation_image_text2image_result: Template;
    evaluation_image_text2image_result_en: Template;
    evaluation_image_text2image_compare: Template;
    evaluation_image_text2image_compare_en: Template;
    evaluation_image_image2image_prompt_only: Template;
    evaluation_image_image2image_prompt_only_en: Template;
    evaluation_image_multiimage_prompt_only: Template;
    evaluation_image_multiimage_prompt_only_en: Template;
    variableExtractionTemplate: Template;
    variableExtractionTemplateEn: Template;
    variableValueGenerationTemplate: Template;
    variableValueGenerationTemplateEn: Template;
    evaluation_rewrite_basic_system: Template;
    evaluation_rewrite_basic_system_en: Template;
    evaluation_rewrite_basic_user: Template;
    evaluation_rewrite_basic_user_en: Template;
    evaluation_rewrite_pro_multi: Template;
    evaluation_rewrite_pro_multi_en: Template;
    evaluation_rewrite_pro_variable: Template;
    evaluation_rewrite_pro_variable_en: Template;
    evaluation_rewrite_generic: Template;
    evaluation_rewrite_generic_en: Template;
    evaluation_structured_compare_pair_judge: Template;
    evaluation_structured_compare_pair_judge_en: Template;
    evaluation_structured_compare_synthesis: Template;
    evaluation_structured_compare_synthesis_en: Template;
    imagePromptCompositionTemplate: Template;
    imagePromptCompositionTemplateEn: Template;
    imagePromptMigrationTemplate: Template;
    imagePromptMigrationTemplateEn: Template;
};

declare const INTERNAL_ENGINE_IDENTITY = "candidate-b-v1";

export { ALL_TEMPLATES, type IHistoryManager, type ILLMService, type IModelManager, INTERNAL_ENGINE_IDENTITY, type IPromptService, type ITemplateManager, type LLMResponse, MemoryStorageProvider, type Message, type OptimizationRequest, PromptService, type StreamHandlers, type Template, TemplateLanguageService, TemplateManager, TemplateProcessor, createPromptService };
