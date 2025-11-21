/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from 'vs/base/common/lifecycle';
import { ICloudAgentService } from 'vs/platform/cloudAgent/common/cloudAgent';
import { IWorkbenchContribution, WorkbenchPhase, registerWorkbenchContribution2 } from 'vs/workbench/common/contributions';
import { INotificationService } from 'vs/platform/notification/common/notification';
import { IQuickInputService } from 'vs/platform/quickinput/common/quickInput';
import { localize } from 'vs/nls';
import { MenuId, MenuRegistry, registerAction2, Action2 } from 'vs/platform/actions/common/actions';
import { ServicesAccessor } from 'vs/platform/instantiation/common/instantiation';
import { KeyCode, KeyMod } from 'vs/base/common/keyCodes';
import { KeybindingWeight } from 'vs/platform/keybinding/common/keybindingsRegistry';

class CloudAgentContribution extends Disposable implements IWorkbenchContribution {
	static readonly ID = 'workbench.contrib.cloudAgent';

	constructor(
		@ICloudAgentService private readonly cloudAgentService: ICloudAgentService,
		@INotificationService private readonly notificationService: INotificationService
	) {
		super();
		this.registerListeners();
	}

	private registerListeners(): void {
		this._register(this.cloudAgentService.onDidConnect(() => {
			this.notificationService.info('Cloud Agent connected');
		}));

		this._register(this.cloudAgentService.onDidDisconnect(() => {
			this.notificationService.warn('Cloud Agent disconnected');
		}));

		this._register(this.cloudAgentService.onDidReceiveMessage((message) => {
			if (message.type === 'error') {
				this.notificationService.error(`Cloud Agent Error: ${JSON.stringify(message.data)}`);
			}
		}));
	}
}

registerWorkbenchContribution2(CloudAgentContribution.ID, CloudAgentContribution, WorkbenchPhase.BlockRestore);

// Command: Connect to Cloud Agent
class ConnectCloudAgentAction extends Action2 {
	constructor() {
		super({
			id: 'cloudAgent.connect',
			title: localize('cloudAgent.connect', 'Connect to Cloud Agent'),
			f1: true,
			keybinding: {
				primary: KeyMod.CtrlCmd | KeyMod.Shift | KeyCode.KeyA,
				weight: KeybindingWeight.WorkbenchContrib
			}
		});
	}

	async run(accessor: ServicesAccessor): Promise<void> {
		const cloudAgentService = accessor.get(ICloudAgentService);
		const quickInputService = accessor.get(IQuickInputService);
		const notificationService = accessor.get(INotificationService);

		const url = await quickInputService.input({
			prompt: 'Enter Cloud Agent URL',
			placeHolder: 'ws://localhost:3000 or https://your-agent.com',
			value: 'http://localhost:3000'
		});

		if (url) {
			try {
				await cloudAgentService.connect(url);
				notificationService.info(`Connected to Cloud Agent at ${url}`);
			} catch (error) {
				notificationService.error(`Failed to connect: ${error}`);
			}
		}
	}
}

// Command: Disconnect from Cloud Agent
class DisconnectCloudAgentAction extends Action2 {
	constructor() {
		super({
			id: 'cloudAgent.disconnect',
			title: localize('cloudAgent.disconnect', 'Disconnect from Cloud Agent'),
			f1: true
		});
	}

	run(accessor: ServicesAccessor): void {
		const cloudAgentService = accessor.get(ICloudAgentService);
		cloudAgentService.disconnect();
	}
}

// Command: Send Test Message
class SendTestMessageAction extends Action2 {
	constructor() {
		super({
			id: 'cloudAgent.sendTest',
			title: localize('cloudAgent.sendTest', 'Send Test Message to Cloud Agent'),
			f1: true
		});
	}

	async run(accessor: ServicesAccessor): Promise<void> {
		const cloudAgentService = accessor.get(ICloudAgentService);
		const notificationService = accessor.get(INotificationService);

		const status = cloudAgentService.getConnectionStatus();
		if (status.status !== 'connected') {
			notificationService.warn('Not connected to Cloud Agent');
			return;
		}

		cloudAgentService.send({
			type: 'command',
			data: { command: 'test', message: 'Hello from AgentCode Desktop' },
			timestamp: Date.now()
		});

		notificationService.info('Test message sent');
	}
}

registerAction2(ConnectCloudAgentAction);
registerAction2(DisconnectCloudAgentAction);
registerAction2(SendTestMessageAction);

// Add to command palette
MenuRegistry.appendMenuItem(MenuId.CommandPalette, {
	command: {
		id: 'cloudAgent.connect',
		title: localize('cloudAgent.connect', 'Connect to Cloud Agent')
	}
});

MenuRegistry.appendMenuItem(MenuId.CommandPalette, {
	command: {
		id: 'cloudAgent.disconnect',
		title: localize('cloudAgent.disconnect', 'Disconnect from Cloud Agent')
	}
});

MenuRegistry.appendMenuItem(MenuId.CommandPalette, {
	command: {
		id: 'cloudAgent.sendTest',
		title: localize('cloudAgent.sendTest', 'Send Test Message to Cloud Agent')
	}
});
