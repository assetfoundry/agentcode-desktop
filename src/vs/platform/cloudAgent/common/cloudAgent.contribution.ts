/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Licensed under the MIT License. See License.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

import { registerSingleton } from 'vs/platform/instantiation/common/extensions';
import { ICloudAgentService } from 'vs/platform/cloudAgent/common/cloudAgent';
import { CloudAgentService } from 'vs/platform/cloudAgent/browser/cloudAgentService';

registerSingleton(ICloudAgentService, CloudAgentService, true);
