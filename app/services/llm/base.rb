module Llm
  class Base
    # Returns response text from LLM provider.
    # @param system_prompt [String, nil] system instructions
    # @param user_text [String] user message
    # @return [String] LLM response text
    def chat(system_prompt, user_text)
      raise NotImplementedError, "#{self.class}#chat must be implemented"
    end
  end
end
