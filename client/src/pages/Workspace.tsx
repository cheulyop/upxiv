import { useParams } from 'react-router-dom';

export default function Workspace() {
    const { id } = useParams();
    
    return (
        <div className="flex h-screen">
            {/* Left Pane: PDF Viewer Placeholder */}
            <div className="w-3/5 bg-gray-200 flex items-center justify-center border-r border-gray-300">
                <div className="text-center text-gray-500">
                    <p className="text-lg font-medium">PDF Viewer</p>
                    <p className="text-sm">Paper ID: {id}</p>
                </div>
            </div>

            {/* Right Pane: Chat Interface Placeholder */}
            <div className="w-2/5 bg-white flex flex-col">
                <div className="border-b p-4 font-bold bg-gray-50">
                    AI Assistant
                </div>
                <div className="flex-1 p-4">
                    <p className="text-gray-400 text-sm">Chat with this paper...</p>
                </div>
                <div className="p-4 border-t">
                    <input 
                        type="text" 
                        placeholder="Ask a question..." 
                        className="w-full border rounded-md px-3 py-2 text-sm"
                        disabled
                    />
                </div>
            </div>
        </div>
    );
}
