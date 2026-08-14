import type { PluginHost, PluginHookContext } from '@cipher/platform-contracts';
import { NotImplementedError } from '@cipher/platform-contracts';

export class NoopPluginHost implements PluginHost {
  async runBeforeJob(_ctx: PluginHookContext): Promise<void> {
    throw new NotImplementedError('NoopPluginHost.runBeforeJob');
  }

  async runAfterJob(_ctx: PluginHookContext): Promise<void> {
    throw new NotImplementedError('NoopPluginHost.runAfterJob');
  }
}
