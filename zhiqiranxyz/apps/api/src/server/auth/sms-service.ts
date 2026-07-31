import { AUTH_ERROR_CODES, type AuthSmsScene } from "@zhiqiranxyz/core";

import { getAppEnv, getSmsTemplateCode, hasAliyunSmsConfig } from "@/server/core/env";
import { AppError } from "@/server/core/errors";

interface SmsSendResult {
  provider: "aliyun";
  providerRequestId: string | null;
  simulated: boolean;
}

async function loadAliyunSmsSdk() {
  const [smsSdk, openApiClient, teaUtil] = await Promise.all([
    import("@alicloud/dysmsapi20170525"),
    import("@alicloud/openapi-client"),
    import("@alicloud/tea-util"),
  ]);

  return {
    Dysmsapi20170525: smsSdk.default,
    SendSmsRequest: smsSdk.SendSmsRequest,
    OpenApiClient: openApiClient,
    RuntimeOptions: teaUtil.RuntimeOptions,
  };
}

async function createAliyunSmsClient() {
  const env = getAppEnv();
  const { Dysmsapi20170525, OpenApiClient } = await loadAliyunSmsSdk();
  const config = new OpenApiClient.Config({
    accessKeyId: env.ALIYUN_SMS_ACCESS_KEY_ID,
    accessKeySecret: env.ALIYUN_SMS_ACCESS_KEY_SECRET,
    endpoint: env.ALIYUN_SMS_ENDPOINT,
  });
  return new Dysmsapi20170525(config);
}

export async function sendVerificationCodeBySms(input: {
  scene: AuthSmsScene;
  phone: string;
  code: string;
}): Promise<SmsSendResult> {
  const env = getAppEnv();

  if (!hasAliyunSmsConfig()) {
    if (env.NODE_ENV === "production") {
      throw new AppError({
        status: 503,
        code: AUTH_ERROR_CODES.smsConfigMissing,
        message: "阿里云短信服务配置缺失，无法发送验证码。",
      });
    }

    return {
      provider: "aliyun",
      providerRequestId: null,
      simulated: true,
    };
  }

  const templateCode = getSmsTemplateCode(input.scene);
  if (!templateCode) {
    throw new AppError({
      status: 503,
      code: AUTH_ERROR_CODES.smsTemplateMissing,
      message: "短信模板未配置，无法发送验证码。",
    });
  }

  const [client, aliyunSdk] = await Promise.all([
    createAliyunSmsClient(),
    loadAliyunSmsSdk(),
  ]);
  const request = new aliyunSdk.SendSmsRequest({
    phoneNumbers: input.phone,
    signName: env.ALIYUN_SMS_SIGN_NAME,
    templateCode,
    templateParam: JSON.stringify({ code: input.code }),
  });

  try {
    const response = await client.sendSmsWithOptions(
      request,
      new aliyunSdk.RuntimeOptions({}),
    );

    if (response.body?.code !== "OK") {
      throw new AppError({
        status: 502,
        code: AUTH_ERROR_CODES.smsSendFailed,
        message: response.body?.message || "阿里云短信发送失败。",
        details: {
          requestId: response.body?.requestId ?? null,
          bizId: response.body?.bizId ?? null,
          code: response.body?.code ?? null,
        },
      });
    }

    return {
      provider: "aliyun",
      providerRequestId: response.body?.bizId ?? response.body?.requestId ?? null,
      simulated: false,
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError({
      status: 502,
      code: AUTH_ERROR_CODES.smsSendFailed,
      message: "阿里云短信服务调用失败。",
      details: {
        reason: error instanceof Error ? error.message : String(error),
      },
    });
  }
}
