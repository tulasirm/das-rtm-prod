// Simple test script to debug the spec creation
async function testSpecCreation() {
    console.log('Testing spec creation...');
    
    const testSpec = {
        name: 'Debug Test API',
        content: 'openapi: 3.0.0\ninfo:\n  title: Debug API\n  version: 1.0.0\npaths:\n  /debug:\n    get:\n      responses:\n        "200":\n          description: OK',
        type: 'yaml',
        description: 'Debug test for spec creation',
        version: '1.0.0'
    };
    
    try {
        console.log('Sending request to /api/api-tests/specs');
        console.log('Request body:', testSpec);
        
        const response = await fetch('/api/api-tests/specs', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(testSpec)
        });
        
        console.log('Response status:', response.status);
        console.log('Response headers:', response.headers);
        
        if (!response.ok) {
            const errorText = await response.text();
            console.error('Response error:', errorText);
            throw new Error(`HTTP ${response.status}: ${errorText}`);
        }
        
        const result = await response.json();
        console.log('Success! Created spec:', result);
        return result;
        
    } catch (error) {
        console.error('Error in testSpecCreation:', error);
        throw error;
    }
}

// Call the test function
testSpecCreation().then(result => {
    console.log('Test completed successfully:', result);
}).catch(error => {
    console.error('Test failed:', error);
});