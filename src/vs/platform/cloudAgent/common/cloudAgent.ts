/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from 'vs/platform/instantiation/common/instantiation';
import { Event } from 'vs/base/common/event';

export const ICloudAgentService = createDecorator<ICloudAgentService>('cloudAgentService');

export interface ICloudAgentMessage {
	type: 'command' | 'response' | 'status' | 'error';
	data: any;
	timestamp: number;
	id?: string;
}

export interface ICloudAgentConnection {
	status: 'disconnected' | 'connecting' | 'connected' | 'error';
	url?: string;
	error?: string;
}

export interface ICloudAgentService {
	readonly _serviceBrand: undefined;

	readonly onDidConnect: Event<void>;
	readonly onDidDisconnect: Event<void>;
	readonly onDidReceiveMessage: Event<ICloudAgentMessage>;
	readonly onDidChangeStatus: Event<ICloudAgentConnection>;

	connect(url: string): Promise<void>;
	disconnect(): void;
	send(message: ICloudAgentMessage): void;
	getConnectionStatus(): ICloudAgentConnection;
}
