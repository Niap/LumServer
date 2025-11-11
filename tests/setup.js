// 测试设置文件
global.console = {
    ...console,
    // 在测试期间抑制console.warn
    warn: jest.fn(),
    // 在测试期间抑制console.log
    log: jest.fn()
};

// 设置测试超时
jest.setTimeout(30000);